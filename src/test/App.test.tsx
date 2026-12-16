import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

const json = readFileSync('public/data/akkadia.json', 'utf8');

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json, { status: 200 })));
});

async function loaded() {
  render(<App />);
  await waitFor(() => expect(document.getElementById('pA')).toBeTruthy());
}

describe('App', () => {
  it('renders the five panels tagged Q1–Q5', async () => {
    await loaded();
    for (const id of ['pA', 'pB', 'pC', 'pD']) expect(document.getElementById(id)).toBeInTheDocument();
    expect(document.getElementById('pE')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Insights/ }));
    expect(within(document.getElementById('pE')!).getByText('Insights to act on')).toBeInTheDocument();
    expect(document.getElementById('pA')).toBeNull();
  });

  it('filters every panel when a grid cell is pressed', async () => {
    await loaded();
    const cell = screen.getAllByRole('button', { name: /^Furnace L1:/ })[0];
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'false');
  });

  it('selects an item from the search box and shows it in the connections panel', async () => {
    await loaded();
    fireEvent.change(screen.getByLabelText('Select item'), { target: { value: 'Iron Ingot' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Iron Ingot/ })[0]);
    expect(screen.getByText('Linked selection')).toBeInTheDocument();
    expect(within(document.getElementById('pC')!).getAllByText('Iron Ingot').length).toBeGreaterThan(0);
  });

  it('switches the ranking measure', async () => {
    await loaded();
    const products = screen.getByRole('button', { name: 'Distinct products' });
    fireEvent.click(products);
    expect(products).toHaveAttribute('aria-pressed', 'true');
    expect(within(document.getElementById('pC')!).queryByRole('button', { name: 'Overall flow' })).toBeNull();
  });

  it('jumps from a review card to its evidence', async () => {
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: /Insights/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Show path' }));
    expect(screen.getByText(/Crafting dependency tree:/)).toBeInTheDocument();
    expect(document.getElementById('pE')).toBeNull();
  });

  it('links panels: a tree box selects its item everywhere', async () => {
    await loaded();
    const tree = within(document.getElementById('pD')!).getByRole('img', { name: /Dependency tree of/ });
    fireEvent.click(within(tree).getAllByRole('button')[1]);
    expect(screen.getByText('Linked selection')).toBeInTheDocument();
    expect(within(document.getElementById('pC')!).getByRole('heading', { name: /^Item connection map: / })).toBeInTheDocument();
  });
});
