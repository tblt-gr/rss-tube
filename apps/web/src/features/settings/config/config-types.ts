export interface FeedFormValues {
  refreshIntervalMinutes: string
  feedPeriodDays: string
  hideNoDescriptionGlobal: boolean
  autoDeleteEnabled: boolean
  hideWatchedGlobal: boolean
  skipShortsOnImport: boolean
}

export interface InterfaceFormValues {
  feedColumns: string
  defaultPlaybackSpeed: number
}

export interface FeedFormErrors {
  refreshIntervalMinutes?: string
  feedPeriodDays?: string
}

export interface InterfaceFormErrors {
  feedColumns?: string
}
