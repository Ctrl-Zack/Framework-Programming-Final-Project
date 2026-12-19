/**
 * Where things are on the tape shelf (ADR-069), shared by the 3D view and the DOM labels.
 * Sizes in cm; they must match scripts/make-shelf.mjs.
 */

/** At most 12 tapes stand on a shelf (FRONTEND_PLAN 4.2): two rows of six. */
export const SHELF_SLOTS = 12;
export const SHELF_COLUMNS = 6;

const SLOT_PITCH = 11.5;
const INNER_HALF_W = 34.5;
const BOARD_TOPS = [1.6, -9.6]; // top of the middle and the bottom board
const RAIL_HEIGHT = 3.0;
const RAIL_FRONT_Z = 2.8;

/**
 * The camera looks straight at the shelf, so the rail fronts lie in a plane facing it and map
 * to the screen linearly: the view shows exactly `width` x `height` cm of that plane.
 */
export const SHELF_VIEW = { width: 78, height: 26, centerY: -0.7, fov: 30 };
export const SHELF_CAMERA_Z =
  RAIL_FRONT_Z + SHELF_VIEW.height / 2 / Math.tan(((SHELF_VIEW.fov / 2) * Math.PI) / 180);

/** A slot's label on the rail under its tape, in percent of the view (CSS left / top / ...). */
export function slotLabelBox(index: number) {
  const row = Math.floor(index / SHELF_COLUMNS);
  const col = index % SHELF_COLUMNS;
  const left = -INNER_HALF_W + SLOT_PITCH * col; // cm, from the shelf centre
  const top = BOARD_TOPS[row];
  const percentX = (cm: number) => ((cm + SHELF_VIEW.width / 2) / SHELF_VIEW.width) * 100;
  const percentY = (cm: number) =>
    ((SHELF_VIEW.centerY + SHELF_VIEW.height / 2 - cm) / SHELF_VIEW.height) * 100;
  return {
    left: `${percentX(left)}%`,
    top: `${percentY(top)}%`,
    width: `${(SLOT_PITCH / SHELF_VIEW.width) * 100}%`,
    height: `${(RAIL_HEIGHT / SHELF_VIEW.height) * 100}%`,
  };
}
