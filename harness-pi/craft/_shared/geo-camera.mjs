/** THE CAMERA A STATIC MAP IS DRAWN ON — the plate, the shapes and the marks all at this rectangle, so the basemap's
 *  coastlines and the data's coordinates stay in register whatever box the copy leaves.
 *  BESIDE the copy: FILL the box (crop, never letterbox). STACKED: FIT inside the band and centre it.
 *  @param {{x:number,y:number,width:number,height:number}} box  @param {number} aspect the plate's width/height
 *  @param {boolean} stacked */
export function cameraIn(box, aspect, stacked) {
  const width = stacked ? Math.min(box.width, box.height * aspect) : Math.max(box.width, box.height * aspect);
  const height = width / aspect;
  return { x: stacked ? box.x + (box.width - width) / 2 : box.x, y: box.y + (box.height - height) / 2, width, height };
}
