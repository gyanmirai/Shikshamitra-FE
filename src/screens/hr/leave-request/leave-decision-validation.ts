import * as Yup from 'yup';

export const leaveRemarksSchema = (rejecting: boolean) => {
  const remarks = Yup.string().trim().max(2000, 'Keep remarks to 2,000 characters or fewer.');
  return rejecting ? remarks.required('Enter a reason for rejecting this leave request.') : remarks;
};
