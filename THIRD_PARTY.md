# Third-party software

The extension bundles [Mediabunny and @mediabunny/mp3-encoder](https://github.com/Vanilagy/mediabunny) 1.66.7 under MPL-2.0. See `Mediabunny-LICENSE.txt` and `MP3-LICENSE.txt` in the extension package. The exact npm distributions and integrity hashes are recorded in `package-lock.json`.

The MP3 encoder includes [LAME](https://lame.sourceforge.io/) compiled to WebAssembly. See `licenses/lame/LICENSE` and `licenses/lame/COPYING` in the extension package. The worker is copied from the encoder distribution without changes. To substitute a compatible worker, replace `mp3.worker.js` in the unpacked extension and reload it in Edge.

FFmpeg is used to generate and check local test media on Windows. It is not bundled in the extension.
