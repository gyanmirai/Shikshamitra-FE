import { useState, StrictMode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { act, screen, fireEvent } from '@testing-library/react';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';

import CustomizableTable from '.';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const columns = [{ id: 'fullName', label: 'Name' }];
const employee = { id: 'employee-1', fullName: 'Abhay Bamrotiya' };

describe('server employee search results', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it.each(['', 'older default'])(
    'keeps the next page when an empty controlled search mounts over %j',
    (defaultSearchTerm) => {
      const onSearch = vi.fn();
      function PagedStaff() {
        const [page, setPage] = useState(1);
        return (
          <CustomizableTable
            tableId="paged-staff"
            columns={columns}
            data={[employee]}
            serverSideSearch
            serverSidePagination
            defaultSearchTerm={defaultSearchTerm}
            searchTerm=""
            totalCount={30}
            page={page - 1}
            onServerPagination={setPage}
            onServerSearch={(value) => {
              onSearch(value);
              setPage(1);
            }}
          />
        );
      }
      renderWithProviders(
        <StrictMode>
          <ThemeProvider theme={createTheme(defaultSettings)}>
            <PagedStaff />
          </ThemeProvider>
        </StrictMode>
      );
      fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
      expect(screen.getByText('11–20 of 30')).toBeVisible();
      act(() => vi.advanceTimersByTime(500));
      expect(onSearch).not.toHaveBeenCalled();
      expect(screen.getByText('11–20 of 30')).toBeVisible();
      const search = screen.getByRole('textbox', { name: /search/i });
      fireEvent.change(search, { target: { value: 'Abhay' } });
      act(() => vi.advanceTimersByTime(500));
      expect(onSearch).toHaveBeenCalledExactlyOnceWith('Abhay');
      fireEvent.change(search, { target: { value: '' } });
      act(() => vi.advanceTimersByTime(500));
      expect(onSearch.mock.calls).toEqual([['Abhay'], ['']]);
    }
  );

  it.each([{ defaultSearchTerm: 'Abhay' }, { searchTerm: 'Abhay' }])(
    'still delivers a saved search once on mount for %o',
    (initial) => {
      const onSearch = vi.fn();
      renderWithProviders(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <CustomizableTable
            tableId="saved-search"
            columns={columns}
            data={[employee]}
            serverSideSearch
            serverSidePagination
            totalCount={1}
            page={0}
            onServerSearch={onSearch}
            {...initial}
          />
        </ThemeProvider>
      );
      act(() => vi.advanceTimersByTime(500));
      expect(onSearch).toHaveBeenCalledExactlyOnceWith('Abhay');
    }
  );

  it.each([
    'Abh',
    'Abhay Bamrotiya',
    '  ABHAY   BAMROTIYA  ',
    'Bamrotiya Abhay',
    'Abhay Kumar Bamrotiya',
    'Abhay\u00a0Bamrotiya',
  ])('keeps the server match for %j and forwards the complete query', (query) => {
    const onSearch = vi.fn();
    renderWithProviders(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <CustomizableTable
          tableId="employee-server-search"
          columns={columns}
          data={[employee]}
          serverSideSearch
          serverSidePagination
          totalCount={1}
          onServerSearch={onSearch}
          noDataText="No Employee Found"
        />
      </ThemeProvider>
    );

    fireEvent.change(screen.getByRole('textbox', { name: /search/i }), {
      target: { value: query },
    });
    act(() => vi.advanceTimersByTime(500));

    expect(onSearch).toHaveBeenLastCalledWith(query);
    expect(screen.getByText(employee.fullName)).toBeVisible();
    expect(screen.queryByText('No Employee Found')).not.toBeInTheDocument();
    expect(screen.getByText('1–1 of 1')).toBeVisible();
  });

  it('keeps a full-name match when legacy data contains collapsed display whitespace', () => {
    renderWithProviders(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <CustomizableTable
          tableId="employee-legacy-spacing"
          columns={columns}
          data={[{ ...employee, fullName: 'Abhay  Bamrotiya' }]}
          defaultSearchTerm="Abhay Bamrotiya"
          serverSideSearch
          noDataText="No Employee Found"
        />
      </ThemeProvider>
    );

    expect(screen.getByText(employee.fullName)).toBeVisible();
    expect(screen.queryByText('No Employee Found')).not.toBeInTheDocument();
  });
});
