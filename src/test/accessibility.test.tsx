import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DashboardView } from '../components/DashboardView';
import { LandingView } from '../components/LandingView';
import { ProfileView } from '../components/ProfileView';
import { SidebarLayout } from '../components/SidebarLayout';
import { createTestWorkspace } from './fixtures';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div data-testid="mock-responsive-container" style={{ width: 600, height: 300 }}>
        {children}
      </div>
    ),
  };
});

describe('WCAG AA Semantic Structure, Landmarks & Keyboard Accessibility', () => {
  it('renders skip links and semantic landmarks on LandingView and SidebarLayout', async () => {
    const user = userEvent.setup();
    const ws = createTestWorkspace();

    const { unmount } = render(
      <LandingView
        isAuthenticated={false}
        onStartAuth={vi.fn()}
        onTryDemo={vi.fn().mockResolvedValue(undefined)}
        onOpenWorkspace={vi.fn()}
        demoLoading={false}
      />
    );

    const landingSkip = screen.getByRole('link', { name: /skip to main content/i });
    expect(landingSkip).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    unmount();

    render(
      <SidebarLayout
        activeRoute="roadmap"
        onNavigate={vi.fn()}
        onOpenLanding={vi.fn()}
        onSignOut={vi.fn()}
        profile={ws.profile}
      >
        <div>Workspace Content</div>
      </SidebarLayout>
    );

    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute('href', '#main-content');
    const activeNavItem = screen.getByRole('button', { name: /learning roadmap/i });
    expect(activeNavItem).toHaveAttribute('aria-current', 'page');

    // Open mobile navigation dialog and close with Escape restoring focus
    const openMenuBtn = screen.getByRole('button', { name: /open navigation menu/i });
    expect(openMenuBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(openMenuBtn);

    const mobileDialog = screen.getByRole('dialog', { name: /workspace navigation/i });
    expect(mobileDialog).toHaveAttribute('aria-modal', 'true');
    expect(openMenuBtn).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /workspace navigation/i })).not.toBeInTheDocument();
    });
    expect(openMenuBtn).toHaveFocus();
  });

  it('enforces accessible Dashboard task validation, toggle states, progressbar, and chart data table', async () => {
    const user = userEvent.setup();
    const ws = createTestWorkspace();
    const onAddTask = vi.fn().mockResolvedValue(undefined);
    const onToggleTask = vi.fn().mockResolvedValue(undefined);

    render(
      <DashboardView
        workspace={ws}
        onNavigate={vi.fn()}
        onAddTask={onAddTask}
        onToggleTask={onToggleTask}
        onDeleteTask={vi.fn().mockResolvedValue(undefined)}
        onHackathonBookmark={vi.fn().mockResolvedValue(undefined)}
        onInternshipBookmark={vi.fn().mockResolvedValue(undefined)}
      />
    );

    // Progressbar accessibility attributes
    const progressBar = screen.getByRole('progressbar', { name: /learning roadmap completion/i });
    expect(progressBar).toHaveAttribute('aria-valuenow', '38');
    expect(progressBar).toHaveAttribute('aria-valuemin', '0');
    expect(progressBar).toHaveAttribute('aria-valuemax', '100');

    // Weekly Progress Chart region + screen-reader data table
    expect(screen.getByRole('region', { name: /weekly progress report chart/i })).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveClass('sr-only');

    // Submit empty task triggers role="alert"
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 2 characters/i);
    expect(onAddTask).not.toHaveBeenCalled();

    // Valid task submission
    await user.type(screen.getByLabelText(/new daily learning task/i), 'Review SQL joins');
    await user.click(screen.getByRole('button', { name: /^add$/i }));
    await waitFor(() => {
      expect(onAddTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Review SQL joins',
        })
      );
    });

    // Toggle task aria-pressed button
    const toggleBtn = screen.getByRole('button', { name: /toggle completion for complete 2 system design flash drills/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    await user.click(toggleBtn);
    expect(onToggleTask).toHaveBeenCalledWith('task-1');
  });

  it('provides accessible labels and status feedback on ProfileView', async () => {
    const user = userEvent.setup();
    const ws = createTestWorkspace();
    const onSaveProfile = vi.fn().mockResolvedValue(undefined);

    render(<ProfileView workspace={ws} onSaveProfile={onSaveProfile} />);

    await user.type(screen.getByLabelText(/new skill name/i), 'Docker');
    await user.click(screen.getByRole('button', { name: /add skill/i }));
    expect(screen.getByLabelText(/docker proficiency/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save profile changes/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/profile saved and career readiness score recalculated/i);
    });
    expect(onSaveProfile).toHaveBeenCalled();
  });
});
