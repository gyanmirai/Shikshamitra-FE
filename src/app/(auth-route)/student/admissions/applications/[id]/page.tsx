import { redirect } from 'next/navigation';
import { getApplicationWorkspaceUrl } from 'src/screens/student/admissions/application-detail/application-return-url';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const [{ id }, { returnTo }] = await Promise.all([params, searchParams]);
  redirect(getApplicationWorkspaceUrl(id, typeof returnTo === 'string' ? returnTo : null));
}
