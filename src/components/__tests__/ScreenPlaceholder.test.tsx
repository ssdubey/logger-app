import { render, screen } from '@testing-library/react-native';

import { ScreenPlaceholder } from '@/components/ScreenPlaceholder';

describe('ScreenPlaceholder', () => {
  it('renders title as an accessible header along with description and note', async () => {
    await render(
      <ScreenPlaceholder
        title="Daily Log"
        description="Scheduled activities appear here."
        milestoneNote="Milestone 4"
      />,
    );

    expect(screen.getByRole('header', { name: 'Daily Log' })).toBeTruthy();
    expect(screen.getByText('Scheduled activities appear here.')).toBeTruthy();
    expect(screen.getByText('Milestone 4')).toBeTruthy();
  });
});
