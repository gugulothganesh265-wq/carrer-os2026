import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../App';
import { AuthView } from '../components/AuthView';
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

describe('Auth & Onboarding Flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates sign-in and registration inputs with accessible alerts before calling handlers', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockResolvedValue(undefined);
    const onRegister = vi.fn().mockResolvedValue(undefined);

    render(
      <AuthView
        initialMode="login"
        onBackToLanding={vi.fn()}
        onLogin={onLogin}
        onRegister={onRegister}
        onTryDemo={vi.fn().mockResolvedValue(undefined)}
      />
    );

    // Invalid email on Sign In
    await user.type(screen.getByLabelText(/student email/i), 'invalid-email');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in to career os/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email address/i);
    expect(onLogin).not.toHaveBeenCalled();

    // Short password on Sign In
    await user.clear(screen.getByLabelText(/student email/i));
    await user.type(screen.getByLabelText(/student email/i), 'student@university.edu');
    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /sign in to career os/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(onLogin).not.toHaveBeenCalled();

    // Switch to Create Account tab and test missing name validation
    const createTab = screen.getByRole('tab', { name: /create account/i });
    await user.click(createTab);
    expect(createTab).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: /create account & continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/full name/i);
    expect(onRegister).not.toHaveBeenCalled();

    // Valid registration submission
    await user.type(screen.getByLabelText(/full name/i), 'Maya Lin');
    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'strongpass99');
    await user.click(screen.getByRole('button', { name: /create account & continue/i }));

    await waitFor(() => {
      expect(onRegister).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Maya Lin',
          email: 'student@university.edu',
          password: 'strongpass99',
        })
      );
    });
  });

  it('navigates from Landing to Demo Student workspace and returns cleanly on Sign Out', async () => {
    const user = userEvent.setup();
    const demoWorkspace = createTestWorkspace();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ token: 'demo-jwt-token', workspace: demoWorkspace }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(<App />);

    // Starts on Landing page
    expect(screen.getByRole('heading', { name: /from career confusion to career clarity/i })).toBeInTheDocument();

    // Click Get Started -> opens AuthView
    await user.click(screen.getByRole('button', { name: /get started/i }));
    expect(screen.getByRole('tab', { name: /create account/i })).toHaveAttribute('aria-selected', 'true');

    // Launch Demo Student
    await user.click(screen.getByRole('button', { name: /continue with demo student/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /welcome back, ananya/i })).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/demo',
      expect.objectContaining({ method: 'POST' })
    );
    expect(screen.getByRole('progressbar', { name: /learning roadmap completion/i })).toHaveAttribute(
      'aria-valuenow',
      '38'
    );

    // Sign Out returns to Landing page
    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(screen.getByRole('button', { name: /launch demo student/i })).toBeInTheDocument();
  });
});
