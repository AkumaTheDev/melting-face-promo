# NFT market social images (1:1, cyan)

Six square adverts for the NFT market, made from real phone-size screens of the live site
(`shots/`, the same captures as the `screen-captures` release): cards, duo, fan, live, mosaic, traits.

- `ad.html?ad=<name>&f=s` draws one at 1080x1080 (`f=p` for 1080x1350).
- `shoot.mjs cards:s,duo:s,…` saves them at 2x (2160x2160) into `out/` with headless Firefox
  (geckodriver on :4444, this folder served on :8799). Check free RAM first and run one browser.
- The finished PNGs live on the `brand-2026-12-19` release (Social images), not in git.
