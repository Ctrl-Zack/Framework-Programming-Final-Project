import { useGLTF } from '@react-three/drei';
import { DRACO_PATH, useModelNodes } from './useModelNodes';

export const DECK_MODEL = '/models/deck.glb';

/** The deck's buttons, in the order they sit on the front panel. */
export const DECK_BUTTONS = ['BtnRew', 'BtnPlay', 'BtnFF', 'BtnStop', 'BtnEject'] as const;
export type DeckButton = (typeof DECK_BUTTONS)[number];

// FRONTEND_PLAN 4.1, plus each button's icon and the meter faces and scales.
const MESHES = [
  'Body',
  'Lid',
  ...DECK_BUTTONS,
  ...DECK_BUTTONS.map((b) => `${b}Icon` as const),
  'VuFace',
  'VuMarks',
  'VuLeft',
  'VuRight',
] as const;
const EMPTIES = ['CassetteSlot'] as const;

/** The nodes of deck.glb by name; `CassetteSlot` is an empty anchor inside the door (`Lid`). */
export const useDeckNodes = () => useModelNodes(DECK_MODEL, MESHES, EMPTIES);

useGLTF.preload(DECK_MODEL, DRACO_PATH);
