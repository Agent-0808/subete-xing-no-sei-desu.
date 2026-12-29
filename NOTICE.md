# NOTICE

本项目「全て兴の所為です。」是游戏 [Message From Aliens](https://store.steampowered.com/app/1858720/)（外星来信）及原曲 [《.》](https://www.youtube.com/watch?v=BYJEXJlHz4U) 的非官方同人作品，与 Artless Games、原作者“全てあなたの所為です。”及相关权利方没有关联。

## 许可范围（混合授权）

根目录的 [LICENSE](LICENSE)（MIT）仅适用于本项目作者编写的源代码与构建配置，包括 `src/**/*.ts`、`src/style.css`、`index.html`、`vite.config.ts`、`tsconfig.json`、`package.json`、`package-lock.json` 等代码与配置文件。

以下素材与数据**不在 MIT 许可范围内**，版权归各自权利人所有，仅为个人非商业同人用途随项目提供：

| 文件                             | 来源与权利说明                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `public/fonts/Xingyu-VF.woff2` | 同人字体 Xingyu（兴语）v1.4，来源 <https://github.com/windlandneko/xingyu> 。非官方同人作品，仅限个人非商业使用；字形版权归 Artless Games。 |
| `public/fonts/GenZenGothic.ttf` | 日文字体「源全ゴシック改」（GenZenGothic）v1.501，作者：全て語り手の所為です，来源 <https://github.com/snowdropQwQ/GenZenGothic-Kai>（非官方镜像，上游 <https://drive.google.com/drive/folders/19WidrJoCmI5qLJV-eR_FydURIwxB2-DSH>）。SIL Open Font License 1.1，Reserved Font Name：源全；许可证全文见 `public/fonts/OFL-GenZenGothic.txt`。 |
| `public/audio/subeana.mp3`     | 由参考视频提取的原曲 [《.》](https://www.youtube.com/watch?v=BYJEXJlHz4U) 音轨；原曲、录音与相关权利归原作者“全てあなたの所為です。”所有。                                                             |
| `public/audio/subeana.lrc`     | 原曲 [《.》](https://www.youtube.com/watch?v=BYJEXJlHz4U) 的日文原版歌词与时间轴。                                                                                             |
| `src/data/subeana.json`        | 外兴语的歌词，是对原曲 [《.》](https://www.youtube.com/watch?v=BYJEXJlHz4U) 歌词的粉丝翻译/演绎；原歌词权利归原作者所有。                                                 |
| `src/data/lexicon.json`        | 游戏数据版权归 Artless Games 所有。                                                                               |

<br />

## 第三方构建依赖

`node_modules/` 中的构建依赖（Vite、TypeScript、Rollup、esbuild、PostCSS 等）各自遵循其原始许可证（MIT / Apache-2.0 / ISC / BSD-3-Clause），仅在开发与构建阶段使用，不随 `dist/` 分发，也未提交到仓库。
