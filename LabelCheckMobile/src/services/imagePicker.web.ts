/// <reference lib="dom" />
// Web photo picking: a hidden <input type="file">. With capture="environment",
// phone browsers open the rear camera directly; desktop browsers open a file dialog.
export type PickResult =
  | { status: 'picked'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'error'; message: string };

function pick(capture: boolean): Promise<PickResult> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (capture) input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    let settled = false;
    const done = (result: PickResult) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(result);
    };
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      done(
        file
          ? { status: 'picked', uri: URL.createObjectURL(file) }
          : { status: 'cancelled' },
      );
    });
    input.addEventListener('cancel', () => done({ status: 'cancelled' }));
    document.body.appendChild(input);
    input.click();
  });
}

export const takePhoto = () => pick(true);
export const pickFromGallery = () => pick(false);
