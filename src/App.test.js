import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

test('renders the studio showcase sections', () => {
  render(<App />);
  expect(screen.getByText(/taking on select projects/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'CogniPOS' })).toHaveAttribute('href', 'https://cognipos.com');
  expect(screen.getByRole('link', { name: 'Collective Cause' })).toHaveAttribute(
    'href',
    'https://collectivecause.org'
  );
  expect(screen.getByText(/Custom Business Systems/i)).toBeInTheDocument();
  expect(screen.getByText(/Privacy & Data/i)).toBeInTheDocument();
});

test('the project chat opens in a modal with the message field focused', () => {
  render(<App />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  userEvent.click(screen.getAllByRole('button', { name: /start a project chat/i })[0]);

  const dialog = screen.getByRole('dialog', { name: /project chat/i });
  expect(within(dialog).getByRole('textbox', { name: 'Message' })).toHaveFocus();
  expect(within(dialog).queryByText(/quick check before we chat/i)).not.toBeInTheDocument();
});

test('suggested replies are stacked and labelled A to D', async () => {
  render(<App />);
  userEvent.click(screen.getAllByRole('button', { name: /start a project chat/i })[0]);
  const option = await screen.findByRole('button', { name: /A\s*A website/i }, { timeout: 8000 });
  expect(option).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /B\s*A mobile app/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /C\s*Business software/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /D\s*Something more complex/i })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus();
});

test('closing and reopening the modal keeps focus on the message field', () => {
  render(<App />);
  userEvent.click(screen.getAllByRole('button', { name: /start a project chat/i })[0]);
  userEvent.click(screen.getByRole('button', { name: /close chat/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  userEvent.click(screen.getAllByRole('button', { name: /start a project chat/i })[1]);
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus();
});
