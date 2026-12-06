# Chat Buddy

An AI co-host for Twitch. It reads your chat, replies in a personality you choose, speaks with the voice you pick, and shows an animated avatar, speech bubble, pop-ups and a custom wheel in an OBS Browser Source.

Made by [thecookiemonsta](https://www.twitch.tv/thecookiemonsta).

## Download

Get `ChatBuddy-portable.exe` from the [Releases](../../releases) page. No install needed: run it, open the Setup page, and follow the steps.

## Run from source

```
npm install
npm start
```

## Build the Windows exe

```
npm install
npx electron-builder --win --dir --publish never
node patch-exe.js
npx electron-builder --win portable --prepackaged dist/win-unpacked --publish never
```

The exe is created in `dist/`. Pushing a tag such as `v1.4.0` makes GitHub build it and attach it to a release automatically.

## Your data

Settings, keys, memory and chat history are stored on your PC in `%APPDATA%\chat-buddy`. They are never part of this repository.

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org). This applies once the project is approved; until then releases are unsigned.

- Signed builds are made only by the GitHub Actions workflow in this repository, from the public source.
- Each signing request is approved by the project owner, thecookiemonsta.
- Chat Buddy talks only to the services you set up (Twitch, your chosen AI and voice providers). It sends nothing to the author.

## License

[MIT](LICENSE)
