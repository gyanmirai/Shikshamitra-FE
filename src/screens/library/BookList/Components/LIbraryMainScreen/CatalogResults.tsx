import type { IBook } from 'src/screens/library/BookManagement/Components/type';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import Image from 'next/image';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Skeleton, ButtonBase, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import noCover from '../../../../../assets/icons/no-cover.png';

import type { CatalogView } from './catalog-query';

export interface CatalogActions {
  onView: (book: IBook) => void;
  onEdit?: (book: IBook) => void;
  onDelete?: (book: IBook) => void;
  onReserveBook?: (book: IBook) => void;
  onViewAllReservationBook: (book: IBook) => void;
}

function bookActions(book: IBook, actions: CatalogActions) {
  const { onView, onEdit, onDelete, onReserveBook, onViewAllReservationBook } = actions;
  const items: AdaptiveThreeDotsAction[] = [
    { id: 'view', label: 'View', icon: GlobalIcons.eye, onClick: () => onView(book) },
  ];
  if (onEdit)
    items.push({ id: 'edit', label: 'Edit', icon: GlobalIcons.edit, onClick: () => onEdit(book) });
  if (onReserveBook)
    items.push({
      id: 'reserve',
      label: 'Reserve Book',
      icon: GlobalIcons.reservation,
      onClick: () => onReserveBook(book),
    });
  items.push({
    id: 'reservations',
    label: 'View Reservations',
    icon: GlobalIcons.eye,
    onClick: () => onViewAllReservationBook(book),
  });
  if (onDelete)
    items.push({
      id: 'delete',
      label: 'Delete',
      icon: GlobalIcons.delete,
      color: 'error.main',
      onClick: () => onDelete(book),
    });
  return items;
}

function CatalogEntry({
  book,
  view,
  actions,
}: {
  book: IBook;
  view: CatalogView;
  actions: CatalogActions;
}) {
  const cover = view === 'cover';
  const summary = view === 'summary';
  const details = [
    book.isbn && `ISBN ${book.isbn}`,
    `${book.numberOfCopies} ${book.numberOfCopies === 1 ? 'copy' : 'copies'}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const publication =
    summary &&
    [
      book.publisher,
      book.edition && `Edition ${book.edition}`,
      book.numberOfPages > 0 && `${book.numberOfPages} pages`,
    ]
      .filter(Boolean)
      .join(' · ');
  const classification =
    summary && [book.subject, book.languageLabel, book.materialLabel].filter(Boolean).join(' · ');

  return (
    <Box
      component="li"
      sx={{
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
        pr: 0.5,
        ...(cover
          ? { flexDirection: 'column', border: 1, borderRadius: 1.5, borderColor: 'divider', p: 1 }
          : { borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }),
      }}
    >
      <ButtonBase
        onClick={() => actions.onView(book)}
        aria-label={`Open ${book.title}`}
        sx={{
          flex: 1,
          width: '100%',
          minWidth: 0,
          justifyContent: 'flex-start',
          flexDirection: cover ? 'column' : 'row',
          gap: 1.5,
          p: cover ? 0.5 : 1.25,
          textAlign: cover ? 'center' : 'left',
          '&.Mui-focusVisible': {
            outline: '2px solid',
            outlineOffset: -2,
            outlineColor: 'primary.main',
          },
        }}
      >
        <Box
          component="span"
          sx={{
            display: 'block',
            borderRadius: 0.75,
            overflow: 'hidden',
            flexShrink: 0,
            bgcolor: 'background.neutral',
            width: cover ? '100%' : summary ? 64 : 44,
            maxWidth: 128,
            aspectRatio: '2 / 3',
          }}
        >
          <Image
            src={book.coverImage ? `${process.env.NEXT_PUBLIC_API_URL}${book.coverImage}` : noCover}
            alt=""
            width={128}
            height={192}
            unoptimized
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </Box>
        <Box component="span" sx={{ display: 'grid', minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography component="span" variant="subtitle2">
            {book.title}
          </Typography>
          <Typography component="span" variant="body2" color="text.secondary">
            {book.author}
          </Typography>
          {publication && (
            <Typography component="span" variant="body2">
              {publication}
            </Typography>
          )}
          {classification && (
            <Typography component="span" variant="body2">
              {classification}
            </Typography>
          )}
          <Typography component="span" variant="caption" color="text.secondary">
            {details}
          </Typography>
        </Box>
      </ButtonBase>
      <AdaptiveThreeDotsActions
        actions={bookActions(book, actions)}
        moreLabel={`More actions for ${book.title}`}
        directActionLimit={cover ? 0 : 2}
        mobileDirectActionLimit={0}
      />
    </Box>
  );
}

export function CatalogSkeleton() {
  return (
    <Box sx={{ p: 1 }} aria-label="Loading books">
      {[1, 2, 3, 4, 5].map((key) => (
        <Skeleton key={key} variant="rounded" height={70} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}

export function CatalogResults({
  view,
  books,
  ...actions
}: CatalogActions & { view: CatalogView; books: IBook[] }) {
  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        minWidth: 0,
        ...(view === 'cover' && {
          display: 'grid',
          gap: 1,
          p: 1,
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 132px), 1fr))',
        }),
      }}
    >
      {books.map((book) => (
        <CatalogEntry key={book.id} book={book} view={view} actions={actions} />
      ))}
    </Box>
  );
}
