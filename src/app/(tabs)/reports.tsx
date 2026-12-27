import { ScreenPlaceholder } from '@/components/ScreenPlaceholder';
import { strings } from '@/localization';

export default function ReportsScreen() {
  return (
    <ScreenPlaceholder
      title={strings.placeholders.reports.title}
      description={strings.placeholders.reports.description}
      milestoneNote={strings.placeholders.reports.milestoneNote}
    />
  );
}
