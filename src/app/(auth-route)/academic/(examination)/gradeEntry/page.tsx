import GradeEntry from 'src/screens/examination/gradeEntry/gradeEntry';
import { GradeEntryProgressRoute } from 'src/screens/examination/gradeEntry/GradeEntryProgressRoute';
import { readGradeEntryProgressScope } from 'src/screens/examination/gradeEntry/grade-entry-progress-link';

const GradeEntryScreen = async ({
  searchParams,
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) => {
  const scope = readGradeEntryProgressScope(await searchParams);
  return scope ? <GradeEntryProgressRoute scope={scope} /> : <GradeEntry />;
};

export default GradeEntryScreen;
