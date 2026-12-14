export const getProjectSubjectLine = (project) => {
  const clientName = project.client || '';
  const rawSubject = project.title && project.title.startsWith(clientName)
    ? project.title.slice(clientName.length).trim()
    : project.title;
  return rawSubject && rawSubject !== clientName ? rawSubject : project.category;
};

export const getProjectDisplayTitle = (project) => {
  const clientName = project.client || '';
  const subjectLine = getProjectSubjectLine(project);
  return [clientName, subjectLine].filter(Boolean).join(' ');
};
