/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Fable 5.2)
 *
 * 🚪🔢 WHICH PORT THE AI DOOR LIVES ON (CHA-793)
 *
 * A "port" is the door number in the address the user pastes into their AI's settings
 * (http://127.0.0.1:<port>/mcp). That address is a promise: if the number changes, the AI
 * gets "connection refused" and the app looks perfectly fine.
 *
 * Door numbers come in two kinds:
 *
 *   • STABLE ones (below 49152). The computer never hands these out by itself. Ours are
 *     47320–47329.
 *   • SHAKY ones (49152 and up). Windows and macOS lend these to any program that needs a
 *     door for a moment, and Windows can also reserve whole blocks of them at startup
 *     (Hyper-V / WSL do this). A door number up here can be gone after any restart.
 *
 * The first fix for CHA-793 stopped the door from MOVING by itself. This file finishes it:
 *
 *   1. "Move to a new port" used to fall back to a random shaky number whenever 47320 was
 *      the thing that was busy. So the one button the error message offers could put you
 *      right back in the range that breaks. Now it walks a short list of stable numbers
 *      first, and only takes a shaky one when every stable one is taken.
 *   2. An install that is ALREADY on a shaky number (anyone who lived through the old
 *      random fallback) gets told so in Settings, with the button to fix it once.
 *   3. The "port is busy" message says which kind of busy it is.
 *
 * This file uses the Rust standard library ONLY, on purpose: its tests run in two seconds
 * with `rustc --test src-tauri/src/mcp_port.rs`, no Tauri build needed.
 */

use std::io::ErrorKind;

/// The door number a fresh install gets.
pub const DEFAULT_PORT: u16 = 47320;

/// Stable door numbers we are willing to use, in the order we try them.
pub const STABLE_PORTS: [u16; 10] = [47320, 47321, 47322, 47323, 47324, 47325, 47326, 47327, 47328, 47329];

/// Where the shaky range starts on Windows and macOS (the IANA "dynamic" range).
/// (Linux lends out 32768–60999 by default, which includes our stable list; there a number can
/// only be borrowed for the length of one connection, and the app waits and retries, so we use
/// one threshold everywhere instead of warning every Linux user about the default.)
pub const SHAKY_PORTS_START: u16 = 49152;

/// True when the computer may lend this door number to another program at any restart.
pub fn is_shaky(port: u16) -> bool {
    port >= SHAKY_PORTS_START
}

/// 🚚 Pick the next door number when the user presses "Move to a new port".
///
/// `current` is the number they are leaving (never offered back: it is the broken one).
/// `is_free` answers "can we open this number right now?".
///
/// Returns a stable number whenever one is free. `None` means every stable number is taken,
/// and the caller may then let the computer choose (a shaky one, which Settings will flag).
pub fn pick_new_port(current: u16, is_free: impl Fn(u16) -> bool) -> Option<u16> {
    STABLE_PORTS.iter().copied().find(|&p| p != current && is_free(p))
}

/// The plain-language reason the door could not open, shown in Settings.
pub fn busy_message(why: ErrorKind, port: u16) -> String {
    match why {
        // Windows answers "access denied" (not "in use") for a number it reserved for itself.
        ErrorKind::PermissionDenied => format!(
            "Your computer has reserved port {} for itself, which can last until the next restart. Chaos Command will keep trying it. If it stays stuck, \"Move to a new port\" picks one the computer doesn't reserve.",
            port
        ),
        _ => format!(
            "Port {} is being used by something else on this computer. Chaos Command will keep trying it, so your AI's saved address will work again once the port is free.",
            port
        ),
    }
}

/// The heads-up for an install that is working today on a shaky number. `None` = nothing to say.
pub fn shaky_warning(port: u16) -> Option<String> {
    if !is_shaky(port) {
        return None;
    }
    Some(format!(
        "Port {} is one your computer can hand to another program after a restart. If that happens your AI can't connect until the port is free again. Moving once to a port the computer leaves alone stops that for good (you'll paste the new address into your AI's settings one time).",
        port
    ))
}

// =============================================================================
// 🧪 TESTS — run alone with: rustc --test src-tauri/src/mcp_port.rs
// =============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    /// The exact trap: the default port is the busy one, the user presses the button the error
    /// offers. They must land on a stable number, never a shaky one.
    #[test]
    fn moving_off_a_busy_default_stays_stable() {
        let only_default_is_busy = |p: u16| p != DEFAULT_PORT;
        let next = pick_new_port(DEFAULT_PORT, only_default_is_busy);
        assert_eq!(next, Some(47321), "should take the next stable number");
        assert!(!is_shaky(next.unwrap()));
    }

    /// Someone stranded on a random number by the old bug moves back to the default.
    #[test]
    fn moving_off_a_shaky_port_goes_to_the_default() {
        assert_eq!(pick_new_port(60609, |_| true), Some(DEFAULT_PORT));
    }

    /// The default is taken by another program AND we are somewhere else: skip it, stay stable.
    #[test]
    fn a_taken_default_is_skipped_not_fatal() {
        let next = pick_new_port(60609, |p| p != DEFAULT_PORT && p != 47321);
        assert_eq!(next, Some(47322));
    }

    /// Never hand back the number being left, even if it looks free this instant.
    #[test]
    fn never_offers_the_port_being_left() {
        for &leaving in STABLE_PORTS.iter() {
            assert_ne!(pick_new_port(leaving, |_| true), Some(leaving));
        }
    }

    /// Only when all ten stable numbers are taken does the caller get to go shaky.
    #[test]
    fn all_stable_taken_says_so() {
        assert_eq!(pick_new_port(DEFAULT_PORT, |_| false), None);
    }

    /// The list itself must never drift into the shaky range, and must lead with the default.
    #[test]
    fn the_stable_list_is_actually_stable() {
        assert_eq!(STABLE_PORTS[0], DEFAULT_PORT);
        for &p in STABLE_PORTS.iter() {
            assert!(!is_shaky(p), "{} is in the range computers hand out", p);
            assert!(p > 1024, "{} would need administrator rights", p);
        }
    }

    #[test]
    fn shaky_line_is_where_windows_draws_it() {
        assert!(!is_shaky(47320));
        assert!(!is_shaky(49151));
        assert!(is_shaky(49152));
        assert!(is_shaky(50592));
        assert!(is_shaky(60925));
    }

    #[test]
    fn warning_only_for_shaky_ports() {
        assert!(shaky_warning(47320).is_none());
        let w = shaky_warning(60609).expect("a shaky port gets a heads-up");
        assert!(w.contains("60609"));
    }

    #[test]
    fn busy_message_names_the_kind_of_busy() {
        let reserved = busy_message(ErrorKind::PermissionDenied, 50001);
        assert!(reserved.contains("reserved") && reserved.contains("50001"));
        let in_use = busy_message(ErrorKind::AddrInUse, 47320);
        assert!(in_use.contains("used by something else") && in_use.contains("47320"));
        // Both promise the same thing: we keep trying, the address does not move.
        assert!(reserved.contains("keep trying") && in_use.contains("keep trying"));
    }
}
