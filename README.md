# Float Frame · Picture-in-Picture

Preview a shared tab, window, or screen, a local video, or the included sample. Float it in a Picture-in-Picture window if your browser supports it.

**[Open the live demo](https://rkmana.github.io/picture-in-picture/)**

1. Choose **Share screen**, **Open local video**, or **Play sample**. Screen sharing only starts after you choose it and approve the browser’s picker. No audio is requested for screen capture.
2. Once the video is ready, select **Enter Picture-in-Picture**. If the button is disabled but your browser offers an in-video PiP control, use that instead.
3. Select **Stop preview** to stop the app’s active screen share. Closing PiP alone does not stop the source.

## Browser behavior

- Screen selection requires a secure context (HTTPS or localhost) and a browser with `getDisplayMedia()`. It may be unavailable on Android or other platforms.
- Chromium can use the standard video PiP API when enabled. Where supported, Safari can use its presentation-mode API. In Firefox and other browsers without a compatible page API, use native video controls if PiP is provided by the browser.
- If either feature is unavailable, local and sample videos can still play inline when their codecs are supported. Local video files and shared screens are not uploaded or recorded.

## Run and test

```sh
python3 -m http.server 8000
npm test
```

Open [localhost:8000](http://localhost:8000). Unit tests cover success, cancellation, retry, track cleanup, PiP rejection, and fallback modes.
