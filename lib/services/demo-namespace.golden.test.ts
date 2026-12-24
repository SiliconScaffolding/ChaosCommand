/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * demo-namespace.golden.test.ts: the sample profile's id is written down as a constant, so check it
 * still matches the one the app works out from the public sample PIN.
 */
import { DEMO_NAMESPACE, namespaceForPin } from '../database/session-crypto'

namespaceForPin('1111').then(ns => {
  const ok = ns === DEMO_NAMESPACE
  console.log(ok ? '  PASS  the sample profile is recognised' : `  FAIL  the app says ${ns}, the constant says ${DEMO_NAMESPACE}`)
  console.log(ok ? '\n✅ demo-namespace: all good' : '\n❌ 1 failed')
  process.exit(ok ? 0 : 1)
})
