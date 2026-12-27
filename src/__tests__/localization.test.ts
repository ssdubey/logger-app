import { strings } from '@/localization';

describe('localization baseline', () => {
  it('defines non-empty labels for all four primary navigation tabs', () => {
    expect(strings.tabs.dailyLog.trim().length).toBeGreaterThan(0);
    expect(strings.tabs.reports.trim().length).toBeGreaterThan(0);
    expect(strings.tabs.activities.trim().length).toBeGreaterThan(0);
    expect(strings.tabs.settings.trim().length).toBeGreaterThan(0);
  });

  it('defines placeholder content for each primary section', () => {
    const sections = Object.values(strings.placeholders);
    expect(sections).toHaveLength(4);
    for (const section of sections) {
      expect(section.title.trim().length).toBeGreaterThan(0);
      expect(section.description.trim().length).toBeGreaterThan(0);
      expect(section.milestoneNote.trim().length).toBeGreaterThan(0);
    }
  });
});
