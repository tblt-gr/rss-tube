import { type FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings, useUpdateSettings } from '@/api/settings'
import { useToastStore } from '@/stores/toast.store'
import styles from './ConfigTab.module.css'

interface FormValues {
  refreshIntervalMinutes: number
  feedPeriodDays: number
  videosPerPage: number
  defaultPlaybackSpeed: number
}

interface FormErrors {
  refreshIntervalMinutes?: string
  feedPeriodDays?: string
  videosPerPage?: string
}

export function ConfigTab() {
  const { t } = useTranslation()
  const { data: settings } = useSettings()
  const { mutate: updateSettings, isPending } = useUpdateSettings()
  const push = useToastStore((s) => s.push)

  const [form, setForm] = useState<FormValues>({
    refreshIntervalMinutes: 15,
    feedPeriodDays: 30,
    videosPerPage: 30,
    defaultPlaybackSpeed: 1.0,
  })

  const [errors, setErrors] = useState<FormErrors>({})

  useEffect(() => {
    if (settings) {
      setForm({
        refreshIntervalMinutes: settings.refreshIntervalMinutes,
        feedPeriodDays: settings.feedPeriodDays,
        videosPerPage: settings.videosPerPage,
        defaultPlaybackSpeed: settings.defaultPlaybackSpeed,
      })
    }
  }, [settings])

  function validate(values: FormValues): FormErrors {
    const errs: FormErrors = {}
    if (values.refreshIntervalMinutes < 5) {
      errs.refreshIntervalMinutes = t('configTab.validationMinRefresh')
    }
    if (values.feedPeriodDays < 1) {
      errs.feedPeriodDays = t('configTab.validationMinPeriod')
    } else if (values.feedPeriodDays > 30) {
      errs.feedPeriodDays = t('configTab.validationMaxPeriod')
    }
    if (values.videosPerPage < 1) {
      errs.videosPerPage = t('configTab.validationMinVideosPerPage')
    } else if (values.videosPerPage > 200) {
      errs.videosPerPage = t('configTab.validationMaxVideosPerPage')
    }
    return errs
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    updateSettings(form, {
      onSuccess: () => push(t('toast.settingsSaved')),
    })
  }

  return (
    <div className={styles.container}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.fields}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="refresh-interval">
              {t('configTab.refreshIntervalLabel')}
            </label>
            <div className={styles.inputRow}>
              <input
                id="refresh-interval"
                className={styles.input}
                type="number"
                min={5}
                max={1440}
                value={form.refreshIntervalMinutes}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    refreshIntervalMinutes: parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
              <span className={styles.unit}>{t('configTab.refreshIntervalUnit')}</span>
            </div>
            {errors.refreshIntervalMinutes && (
              <p className={styles.error} role="alert">
                {errors.refreshIntervalMinutes}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="feed-period">
              {t('configTab.feedPeriodLabel')}
            </label>
            <div className={styles.inputRow}>
              <input
                id="feed-period"
                className={styles.input}
                type="number"
                min={1}
                max={30}
                value={form.feedPeriodDays}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    feedPeriodDays: parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
              <span className={styles.unit}>{t('configTab.feedPeriodUnit')}</span>
            </div>
            {errors.feedPeriodDays && (
              <p className={styles.error} role="alert">
                {errors.feedPeriodDays}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="videos-per-page">
              {t('configTab.videosPerPageLabel')}
            </label>
            <div className={styles.inputRow}>
              <input
                id="videos-per-page"
                className={styles.input}
                type="number"
                min={1}
                max={200}
                value={form.videosPerPage}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    videosPerPage: parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
              <span className={styles.unit}>{t('configTab.videosPerPageUnit')}</span>
            </div>
            {errors.videosPerPage && (
              <p className={styles.error} role="alert">
                {errors.videosPerPage}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="playback-speed">
              {t('configTab.playbackSpeedLabel')}
              <span className={styles.speedValue}>{form.defaultPlaybackSpeed}x</span>
            </label>
            <input
              id="playback-speed"
              className={styles.slider}
              type="range"
              min={0.25}
              max={2}
              step={0.25}
              value={form.defaultPlaybackSpeed}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  defaultPlaybackSpeed: parseFloat(e.target.value),
                }))
              }
            />
          </div>
        </div>
        <div className={styles.actions}>
          <button type="submit" className={styles.submitButton} disabled={isPending}>
            {isPending ? t('configTab.saving') : t('configTab.saveButton')}
          </button>
        </div>
      </form>
    </div>
  )
}
