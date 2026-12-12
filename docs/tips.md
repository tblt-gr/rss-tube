# Tips

You can install [uBlock Origin](https://github.com/gorhill/uBlock) to block ads and trackers and [SponsorBlock](https://github.com/ajayyy/SponsorBlock) to block ads on YouTube.

You can add the following line in uBlock Origin's "My filters" tab to adjust player disposition:

```
www.youtube.com##.ytmVideoInfoHost
www.youtube.com##.fullscreen-action-menu
www.youtube.com##.ytPlayerProgressBarHostLowerPlayer:style(bottom: 0 !important;left:0 !important; right: 0 !important; height: 18px !important)
www.youtube.com##.player-controls-bottom-left:style(left:-10px !important; bottom: 12px !important)
www.youtube.com##.player-controls-bottom-right:style(right:0 !important; bottom: 12px !important)
www.youtube.com##.ytwPlayerTopControlsContainerWithLeftContent:style(position: unset !important; justify-content: end !important; margin-right: 35px;)
www.youtube.com##.ytmEmbedsInfoPanelRendererHost
```
