export const getScoreMessage = (score: number): string => {
  if (score >= 90) return "Excepcional";
  if (score >= 80) return "Excelente";
  if (score >= 70) return "Bom";
  if (score >= 60) return "Razoável";
  if (score >= 50) return "Regular";
  return "Precisa melhorar";
};
