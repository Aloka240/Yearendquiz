import PlayerFlow from "@/components/PlayerFlow";

export default async function QuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PlayerFlow quizId={id} />;
}
