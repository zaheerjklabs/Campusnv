import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminPage } from '../pages/Admin/AdminPage';
import { ExplorePage } from '../pages/Explore/ExplorePage';

describe('CampusNav pages', () => {
  it('renders AdminPage login gate when unauthenticated', () => {
    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    expect(screen.getByText('CampusNav Admin Login')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Admin Console/i })).toBeInTheDocument();
  });

  it('renders ExplorePage with the 6 uploaded real campus photographs', () => {
    render(
      <MemoryRouter>
        <ExplorePage />
      </MemoryRouter>
    );

    expect(screen.getByText('Virtual Campus Exploration')).toBeInTheDocument();
    expect(screen.getByText(/Campus Photographs \(6\)/i)).toBeInTheDocument();
    expect(screen.getByText('Main Building Front Exterior')).toBeInTheDocument();
    expect(screen.getByText('Central Courtyard & Stage')).toBeInTheDocument();
  });
});
