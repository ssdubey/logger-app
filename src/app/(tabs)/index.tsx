import { ScreenPlaceholder } from '@/components/ScreenPlaceholder';
import { strings } from '@/localization';

export default function DailyLogScreen() {
  return (
    <ScreenPlaceholder
      title={strings.placeholders.dailyLog.title}
      description={strings.placeholders.dailyLog.description}
      milestoneNote={strings.placeholders.dailyLog.milestoneNote}
    />
  );
}
