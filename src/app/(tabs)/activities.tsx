import { ScreenPlaceholder } from '@/components/ScreenPlaceholder';
import { strings } from '@/localization';

export default function ActivitiesScreen() {
  return (
    <ScreenPlaceholder
      title={strings.placeholders.activities.title}
      description={strings.placeholders.activities.description}
      milestoneNote={strings.placeholders.activities.milestoneNote}
    />
  );
}
