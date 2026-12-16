import { createContext } from 'react';

/** Lets any panel's "only repair and enhance recipes" notice switch them on without prop drilling. */
export const MaintContext = createContext<(include: boolean) => void>(() => {});
