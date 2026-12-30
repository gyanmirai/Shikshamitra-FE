import type { RootState } from 'src/redux/store';
import type { LibraryPaginatedList } from 'src/redux/library/library-adapters';
import type { IBook } from 'src/screens/library/BookManagement/Components/type';

import { useSelector } from 'react-redux';
import { useGetAllBooksQuery } from 'src/redux/library/bookList/bookList-api';

import { useSettledText } from '../../../circulation/useSettledText';
import { readCatalogQuery, changeCatalogQuery } from './catalog-query';
import { useLibraryListLocation } from '../../../useLibraryListLocation';

export function useCatalogPage() {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const academicYearId = (currentYear as { id?: string })?.id;
  const { params, replace } = useLibraryListLocation();
  const criteria = readCatalogQuery(params, academicYearId);
  const search = useSettledText(criteria.search);
  const settling = criteria.search.trim() !== search;
  const shortSearch = criteria.search.trim().length === 1;
  const query = useGetAllBooksQuery(
    {
      academicYearId,
      page: criteria.page,
      pageSize: criteria.pageSize,
      ...(search && { search }),
      ...(criteria.alphabet !== 'ALL' && { alphabet: criteria.alphabet }),
    },
    { skip: !academicYearId || settling || shortSearch, refetchOnMountOrArgChange: true }
  );

  const update = (changes: Record<string, string | number>) => {
    replace(changeCatalogQuery(params, academicYearId, changes));
  };

  return {
    ...query,
    isFetching: settling || query.isFetching,
    shortSearch,
    currentData: query.currentData as LibraryPaginatedList<IBook> | undefined,
    academicYearId,
    criteria,
    update,
  };
}
