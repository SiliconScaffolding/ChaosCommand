/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.6)
 *
 * 🩺📅 The React side of lib/appointments/provider-records.ts. Every screen that
 * needs doctors, appointment plans or appointment reviews uses this one hook, so
 * they can't disagree about where those things live.
 *
 * It also looks after an appointment's two helpers: its entry on the in-app
 * calendar and its reminder.
 */
'use client'

import { useCallback, useEffect, useState } from 'react'
import { useDailyData } from '@/lib/database/hooks/use-daily-data'
import { CATEGORIES, formatDateForStorage } from '@/lib/database/dexie-db'
import {
  AppointmentPlan,
  AppointmentReview,
  Provider,
  ProviderRecords,
  appointmentDay,
  deleteProviderRecord,
  loadProviderRecords,
  saveProviderRecord,
} from '@/lib/appointments/provider-records'

const EMPTY: ProviderRecords = { providers: [], plans: [], reviews: [] }

export function useProviderRecords() {
  const { getAllCategoryData, saveData, deleteData } = useDailyData()
  const [records, setRecords] = useState<ProviderRecords>(EMPTY)
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    const next = await loadProviderRecords(getAllCategoryData)
    setRecords(next)
    setLoaded(true)
    return next
  }, [getAllCategoryData])

  useEffect(() => { void reload() }, [reload])

  const store = { getAllCategoryData, saveData, deleteData }

  /** Take an appointment off the in-app calendar and cancel its reminder. */
  const clearExtras = async (plan: AppointmentPlan) => {
    try {
      await deleteData(plan.appointmentDate, CATEGORIES.DAILY, `appointment-${plan.id}`)
      // Older versions kept the reminder as a calendar row of its own.
      const oldReminderDay = new Date(plan.appointmentDate)
      if (!Number.isNaN(oldReminderDay.getTime())) {
        oldReminderDay.setDate(oldReminderDay.getDate() - (plan.reminderDays || 0))
        await deleteData(formatDateForStorage(oldReminderDay), CATEGORIES.DAILY, `reminder-${plan.id}`)
      }
      const { cancelReminder } = await import('@/lib/services/notification-service')
      await cancelReminder(`appointment-${plan.id}`)
    } catch (error) {
      console.warn('Could not tidy up the appointment calendar entry or reminder:', error)
    }
  }

  const addToCalendar = async (plan: AppointmentPlan) => {
    try {
      await saveData(plan.appointmentDate, CATEGORIES.DAILY, `appointment-${plan.id}`, JSON.stringify({
        id: `appointment-${plan.id}`,
        title: `📅 Appointment: ${plan.providerName}`,
        time: plan.appointmentTime,
        notes: `Goals: ${plan.appointmentGoals}\n\nSymptoms to discuss: ${plan.newSymptoms}\n\nQuestions: ${plan.questionsToAsk}`,
        category: 'appointment',
        type: 'appointment',
        providerId: plan.providerId,
        appointmentId: plan.id,
      }))
    } catch (error) {
      console.error('Failed to add to calendar:', error)
    }
  }

  const addReminder = async (plan: AppointmentPlan) => {
    try {
      // 9am local time, that many days before. Morning, so it isn't a midnight ping.
      const fireAt = appointmentDay(plan.appointmentDate)
      fireAt.setDate(fireAt.getDate() - plan.reminderDays)
      fireAt.setHours(9, 0, 0, 0)
      if (fireAt.getTime() <= Date.now()) return // already gone by; nothing useful to say

      const { scheduleReminder } = await import('@/lib/services/notification-service')
      const days = plan.reminderDays
      const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} day(s)`
      await scheduleReminder({
        id: `appointment-${plan.id}`,
        title: `Appointment with ${plan.providerName}`,
        body: `You have an appointment ${when}${plan.appointmentTime ? ` at ${plan.appointmentTime}` : ''}.`,
        fireAt: fireAt.toISOString(),
        source: `appointment-${plan.id}`,
      })
    } catch (error) {
      console.error('Failed to create reminder:', error)
    }
  }

  const saveProvider = async (provider: Provider) => {
    await saveProviderRecord(store, 'provider', provider)
    await reload()
  }
  const deleteProvider = async (id: string) => {
    await deleteProviderRecord(store, 'provider', id)
    await reload()
  }

  const savePlan = async (plan: AppointmentPlan) => {
    const before = records.plans.find(p => p.id === plan.id)
    await saveProviderRecord(store, 'plan', plan)
    // An edited appointment may have moved to another day: clear the old one first.
    if (before) await clearExtras(before)
    if (plan.addToCalendar) await addToCalendar(plan)
    if (plan.reminderEnabled) await addReminder(plan)
    await reload()
  }
  const deletePlan = async (id: string) => {
    const before = records.plans.find(p => p.id === id)
    await deleteProviderRecord(store, 'plan', id)
    if (before) await clearExtras(before)
    await reload()
  }

  const saveReview = async (review: AppointmentReview) => {
    await saveProviderRecord(store, 'review', review)
    await reload()
  }
  const deleteReview = async (id: string) => {
    await deleteProviderRecord(store, 'review', id)
    await reload()
  }

  return {
    ...records, loaded, reload,
    saveProvider, deleteProvider,
    savePlan, deletePlan,
    saveReview, deleteReview,
  }
}
