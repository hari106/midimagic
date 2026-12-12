import { useEffect, useReducer } from 'react';
import { loadProject, reducer, saveProject } from './project';

/** The song state, loaded from and saved to local storage. */
export function useProject() {
  const [project, dispatch] = useReducer(reducer, undefined, loadProject);
  useEffect(() => saveProject(project), [project]);
  return [project, dispatch] as const;
}
