export const en = {
  app: {
    name: 'Logger',
  },
  tabs: {
    dailyLog: 'Daily Log',
    reports: 'Reports',
    activities: 'Activities',
    settings: 'Settings',
  },
  placeholders: {
    dailyLog: {
      title: 'Daily Log',
      description: 'Your scheduled activities and daily entries will appear here.',
      milestoneNote: 'Foundation ready — scheduled for Milestone 4.',
    },
    reports: {
      title: 'Reports',
      description: 'Historical trends, comparisons, and exports will appear here.',
      milestoneNote: 'Foundation ready — scheduled for Milestone 6.',
    },
    activities: {
      title: 'Activities',
      description:
        'Manage categories, activities, tracking fields, schedules, shortcuts, and archived items here.',
      milestoneNote: 'Foundation ready — scheduled for Milestone 3.',
    },
    settings: {
      title: 'Settings',
      description:
        'Configure appearance, global report layout, backup and restore, storage management, diagnostics, and data reset here.',
      milestoneNote: 'Foundation ready — scheduled for Milestones 7 and 8.',
    },
  },
  activities: {
    loading: 'Loading activities…',
    errorTitle: 'Could not load activities',
    retry: 'Try Again',
    emptyTitle: 'No categories or activities yet',
    emptyDescription:
      'Your local database is ready. Category and activity creation will be available in Step 3.2.',
    categoriesSection: 'Categories',
    activitiesSection: 'Activities',
  },
} as const;

export type AppStrings = typeof en;
