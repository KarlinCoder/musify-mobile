export const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const day = date.getDate();
  const month = date.toLocaleString("es", { month: "long" });
  const year = date.getFullYear();
  return `${day} de ${month} del ${year}`;
};
