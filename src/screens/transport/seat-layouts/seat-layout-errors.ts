import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';

export function seatLayoutError(error: unknown) {
  const { errorCode, detail } = parseApiProblemDetail(error);
  if (errorCode === 'TR:Setting:030012') return 'Seat layout name already exists.';
  if (errorCode === 'TR:Setting:030013') return 'Choose an active vehicle type.';
  if (errorCode === 'TR:Setting:030011') return 'Check the seat layout and try again.';
  return !isGenericApiProblemMessage(detail) && !isApiProblemCodeMessage(detail)
    ? detail
    : 'Could not save the seat layout. Try again.';
}
