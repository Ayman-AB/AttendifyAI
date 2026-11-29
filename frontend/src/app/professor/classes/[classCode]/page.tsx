import ProfessorClassDetail from '../../../../views/ProfessorClassDetail';

export default async function ProfessorClassPage({ params }: { params: Promise<{ classCode: string }> }) {
  const { classCode } = await params;
  return <ProfessorClassDetail key={classCode} code={decodeURIComponent(classCode)} />;
}
