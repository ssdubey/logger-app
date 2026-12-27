import { ScreenPlaceholder } from '@/components/ScreenPlaceholder';
import { strings } from '@/localization';

export default function SettingsScreen() {
  return (
    <ScreenPlaceholder
      title={strings.placeholders.settings.title}
      description={strings.placeholders.settings.description}
      milestoneNote={strings.placeholders.settings.milestoneNote}
    />
  );
}
