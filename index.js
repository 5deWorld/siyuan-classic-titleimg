/**
 * 经典题头图（Classic Title Images）
 *
 * 在 SiYuan 新版「图片图库」之外，恢复 v3.7.1 及更早版本内置的 74 款 CSS 渐变/纹理题头图，
 * 并额外提供 12 款「扩展经典」图案（源自本插件 preview.png 里的 12 张色卡）。
 * 插件不修改 SiYuan 源码，也不覆盖官方功能：
 *   1. 官方图库（内置按钮）顶部多出「官方经典」「扩展经典」两个分类，图片分类照常使用；
 *   2. 题头图工具栏多一个按钮，可直接打开复刻旧版的选择器（含两组图案）；
 *   3. 题头图上的骰子（随机）按钮支持 4 种来源：混合、仅官方图片、仅官方经典、仅扩展经典；
 *   4. 图片题头图会多出「拖动位置」按钮，插件把骰子移到它之后，让连续随机时骰子始终在指针下。
 *
 * 选中图案后，写入方式与官方完全一致：修改 Background.ial["title-img"] -> Background.render()
 * -> POST /api/attr/setBlockAttrs。因此文档属性、导出、同步、其他客户端都能正常识别。
 */
const {
    Plugin,
    Dialog,
    Setting,
    fetchPost,
    getAllEditor,
    showMessage,
} = require("siyuan");

// 由 scripts/build.mjs 生成，请勿手工修改本段数据。
// 来源: siyuan c901a60323 app/src/protyle/header/Background.ts
// 校验: 与 v3.7.1 逐条一致，共 74 条，sha256 前缀 4f8504248ee65e7a
const CLASSIC_BGS = [
    "background:radial-gradient(black 3px, transparent 4px),radial-gradient(black 3px, transparent 4px),linear-gradient(#fff 4px, transparent 0),linear-gradient(45deg, transparent 74px, transparent 75px, #a4a4a4 75px, #a4a4a4 76px, transparent 77px, transparent 109px),linear-gradient(-45deg, transparent 75px, transparent 76px, #a4a4a4 76px, #a4a4a4 77px, transparent 78px, transparent 109px),#fff;background-size: 109px 109px, 109px 109px,100% 6px, 109px 109px, 109px 109px;background-position: 54px 55px, 0px 0px, 0px 0px, 0px 0px, 0px 0px;",
    "background: linear-gradient(45deg, #dca 12%, transparent 0, transparent 88%, #dca 0),linear-gradient(135deg, transparent 37%, #a85 0, #a85 63%, transparent 0),linear-gradient(45deg, transparent 37%, #dca 0, #dca 63%, transparent 0) #753;background-size: 25px 25px;",
    "background: linear-gradient(315deg, transparent 75%, #d45d55 0)-10px 0, linear-gradient(45deg, transparent 75%, #d45d55 0)-10px 0, linear-gradient(135deg, #a7332b 50%, transparent 0) 0 0, linear-gradient(45deg, #6a201b 50%, #561a16 0) 0 0 #561a16;background-size: 20px 20px;",
    "background: linear-gradient(#ffffff 50%, rgba(255,255,255,0) 0) 0 0, radial-gradient(circle closest-side, #FFFFFF 53%, rgba(255,255,255,0) 0) 0 0, radial-gradient(circle closest-side, #FFFFFF 50%, rgba(255,255,255,0) 0) 55px 0 #48B;background-size: 110px 200px;background-repeat: repeat-x;",
    "background:radial-gradient(circle farthest-side at 0% 50%,#fb1 23.5%,rgba(240,166,17,0) 0)21px 30px, radial-gradient(circle farthest-side at 0% 50%,#B71 24%,rgba(240,166,17,0) 0)19px 30px, linear-gradient(#fb1 14%,rgba(240,166,17,0) 0, rgba(240,166,17,0) 85%,#fb1 0)0 0, linear-gradient(150deg,#fb1 24%,#B71 0,#B71 26%,rgba(240,166,17,0) 0,rgba(240,166,17,0) 74%,#B71 0,#B71 76%,#fb1 0)0 0, linear-gradient(30deg,#fb1 24%,#B71 0,#B71 26%,rgba(240,166,17,0) 0,rgba(240,166,17,0) 74%,#B71 0,#B71 76%,#fb1 0)0 0, linear-gradient(90deg,#B71 2%,#fb1 0,#fb1 98%,#B71 0%)0 0 #fb1;background-size: 40px 60px;",
    "background-color: gray;background-image: linear-gradient(transparent 50%, rgba(255,255,255,.5) 50%);background-size: 50px 50px;",
    "background-color: gray;background-image: linear-gradient(90deg, transparent 50%, rgba(255,255,255,.5) 50%);background-size: 50px 50px;",
    "background-color: #026873;background-image: linear-gradient(90deg, rgba(255,255,255,.07) 50%, transparent 50%),linear-gradient(90deg, rgba(255,255,255,.13) 50%, transparent 50%),linear-gradient(90deg, transparent 50%, rgba(255,255,255,.17) 50%),linear-gradient(90deg, transparent 50%, rgba(255,255,255,.19) 50%);background-size: 13px, 29px, 37px, 53px;",
    "background-color: gray;background-image: repeating-linear-gradient(45deg, transparent, transparent 35px, rgba(255,255,255,.5) 35px, rgba(255,255,255,.5) 70px);",
    "background-color:white;background-image: linear-gradient(90deg, rgba(200,0,0,.5) 50%, transparent 50%),linear-gradient(rgba(200,0,0,.5) 50%, transparent 50%);background-size:50px 50px;",
    "background-color:#269;background-image: linear-gradient(white 2px, transparent 2px),linear-gradient(90deg, white 2px, transparent 2px),linear-gradient(rgba(255,255,255,.3) 1px, transparent 1px),linear-gradient(90deg, rgba(255,255,255,.3) 1px, transparent 1px);background-size: 100px 100px, 100px 100px, 20px 20px, 20px 20px;background-position:-2px -2px, -2px -2px, -1px -1px, -1px -1px;",
    "background-color: #fff;background-image:linear-gradient(90deg, transparent 79px, #abced4 79px, #abced4 81px, transparent 81px),linear-gradient(#eee .1em, transparent .1em);background-size: 100% 1.2em;",
    "background-color: hsl(34, 53%, 82%);background-image: repeating-linear-gradient(45deg, transparent 5px, hsla(197, 62%, 11%, 0.5) 5px, hsla(197, 62%, 11%, 0.5) 10px, hsla(5, 53%, 63%, 0) 10px, hsla(5, 53%, 63%, 0) 35px, hsla(5, 53%, 63%, 0.5) 35px, hsla(5, 53%, 63%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 50px, hsla(197, 62%, 11%, 0) 50px, hsla(197, 62%, 11%, 0) 60px, hsla(5, 53%, 63%, 0.5) 60px, hsla(5, 53%, 63%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 80px, hsla(35, 91%, 65%, 0) 80px, hsla(35, 91%, 65%, 0) 90px, hsla(5, 53%, 63%, 0.5) 90px, hsla(5, 53%, 63%, 0.5) 110px, hsla(5, 53%, 63%, 0) 110px, hsla(5, 53%, 63%, 0) 120px, hsla(197, 62%, 11%, 0.5) 120px, hsla(197, 62%, 11%, 0.5) 140px),repeating-linear-gradient(135deg, transparent 5px, hsla(197, 62%, 11%, 0.5) 5px, hsla(197, 62%, 11%, 0.5) 10px, hsla(5, 53%, 63%, 0) 10px, hsla(5, 53%, 63%, 0) 35px, hsla(5, 53%, 63%, 0.5) 35px, hsla(5, 53%, 63%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 50px, hsla(197, 62%, 11%, 0) 50px, hsla(197, 62%, 11%, 0) 60px, hsla(5, 53%, 63%, 0.5) 60px, hsla(5, 53%, 63%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 80px, hsla(35, 91%, 65%, 0) 80px, hsla(35, 91%, 65%, 0) 90px, hsla(5, 53%, 63%, 0.5) 90px, hsla(5, 53%, 63%, 0.5) 110px, hsla(5, 53%, 63%, 0) 110px, hsla(5, 53%, 63%, 0) 140px, hsla(197, 62%, 11%, 0.5) 140px, hsla(197, 62%, 11%, 0.5) 160px);",
    "background-color: hsl(2, 57%, 40%);background-image: repeating-linear-gradient(transparent, transparent 50px, rgba(0,0,0,.4) 50px, rgba(0,0,0,.4) 53px, transparent 53px, transparent 63px, rgba(0,0,0,.4) 63px, rgba(0,0,0,.4) 66px, transparent 66px, transparent 116px, rgba(0,0,0,.5) 116px, rgba(0,0,0,.5) 166px, rgba(255,255,255,.2) 166px, rgba(255,255,255,.2) 169px, rgba(0,0,0,.5) 169px, rgba(0,0,0,.5) 179px, rgba(255,255,255,.2) 179px, rgba(255,255,255,.2) 182px, rgba(0,0,0,.5) 182px, rgba(0,0,0,.5) 232px, transparent 232px),repeating-linear-gradient(270deg, transparent, transparent 50px, rgba(0,0,0,.4) 50px, rgba(0,0,0,.4) 53px, transparent 53px, transparent 63px, rgba(0,0,0,.4) 63px, rgba(0,0,0,.4) 66px, transparent 66px, transparent 116px, rgba(0,0,0,.5) 116px, rgba(0,0,0,.5) 166px, rgba(255,255,255,.2) 166px, rgba(255,255,255,.2) 169px, rgba(0,0,0,.5) 169px, rgba(0,0,0,.5) 179px, rgba(255,255,255,.2) 179px, rgba(255,255,255,.2) 182px, rgba(0,0,0,.5) 182px, rgba(0,0,0,.5) 232px, transparent 232px),repeating-linear-gradient(125deg, transparent, transparent 2px, rgba(0,0,0,.2) 2px, rgba(0,0,0,.2) 3px, transparent 3px, transparent 5px, rgba(0,0,0,.2) 5px);",
    "background-color: #eee;background-image: linear-gradient(45deg, black 25%, transparent 25%, transparent 75%, black 75%, black),linear-gradient(-45deg, black 25%, transparent 25%, transparent 75%, black 75%, black);background-size: 60px 60px;",
    "background-color: #eee;background-image: linear-gradient(45deg, black 25%, transparent 25%, transparent 75%, black 75%, black),linear-gradient(45deg, black 25%, transparent 25%, transparent 75%, black 75%, black);background-size: 60px 60px;background-position: 0 0, 30px 30px;",
    "background:linear-gradient(-45deg, white 25%, transparent 25%, transparent 75%, black 75%, black) 0 0, linear-gradient(-45deg, black 25%, transparent 25%, transparent 75%, white 75%, white) 1em 1em, linear-gradient(45deg, black 17%, transparent 17%, transparent 25%, black 25%, black 36%, transparent 36%, transparent 64%, black 64%, black 75%, transparent 75%, transparent 83%, black 83%) 1em 1em;background-color: white;background-size: 2em 2em;",
    "background-color:#001;background-image: radial-gradient(white 15%, transparent 16%),radial-gradient(white 15%, transparent 16%);background-size: 60px 60px;background-position: 0 0, 30px 30px;",
    "background-color:#556;background-image: linear-gradient(30deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(150deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(30deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(150deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(60deg, #99a 25%, transparent 25.5%, transparent 75%, #99a 75%, #99a),linear-gradient(60deg, #99a 25%, transparent 25.5%, transparent 75%, #99a 75%, #99a);background-size:80px 140px;background-position: 0 0, 0 0, 40px 70px, 40px 70px, 0 0, 40px 70px;",
    "background-color:silver;background-image:radial-gradient(circle at 100% 150%, silver 24%, white 24%, white 28%, silver 28%, silver 36%, white 36%, white 40%, transparent 40%, transparent),radial-gradient(circle at 0    150%, silver 24%, white 24%, white 28%, silver 28%, silver 36%, white 36%, white 40%, transparent 40%, transparent),radial-gradient(circle at 50%  100%, white 10%, silver 10%, silver 23%, white 23%, white 30%, silver 30%, silver 43%, white 43%, white 50%, silver 50%, silver 63%, white 63%, white 71%, transparent 71%, transparent),radial-gradient(circle at 100% 50%, white 5%, silver 5%, silver 15%, white 15%, white 20%, silver 20%, silver 29%, white 29%, white 34%, silver 34%, silver 44%, white 44%, white 49%, transparent 49%, transparent),radial-gradient(circle at 0    50%, white 5%, silver 5%, silver 15%, white 15%, white 20%, silver 20%, silver 29%, white 29%, white 34%, silver 34%, silver 44%, white 44%, white 49%, transparent 49%, transparent);background-size: 100px 50px;",
    "background-color: silver;background-image: linear-gradient(335deg, #b00 23px, transparent 23px),linear-gradient(155deg, #d00 23px, transparent 23px),linear-gradient(335deg, #b00 23px, transparent 23px),linear-gradient(155deg, #d00 23px, transparent 23px);background-size: 58px 58px;background-position: 0px 2px, 4px 35px, 29px 31px, 34px 6px;",
    "background-color:#def;background-image: radial-gradient(closest-side, transparent 98%, rgba(0,0,0,.3) 99%),radial-gradient(closest-side, transparent 98%, rgba(0,0,0,.3) 99%);background-size:80px 80px;background-position:0 0, 40px 40px;",
    "background-image:radial-gradient(closest-side, transparent 0%, transparent 75%, #B6CC66 76%, #B6CC66 85%, #EDFFDB 86%, #EDFFDB 94%, #FFFFFF 95%, #FFFFFF 103%, #D9E6A7 104%, #D9E6A7 112%, #798B3C 113%, #798B3C 121%, #FFFFFF 122%, #FFFFFF 130%, #E0EAD7 131%, #E0EAD7 140%),radial-gradient(closest-side, transparent 0%, transparent 75%, #B6CC66 76%, #B6CC66 85%, #EDFFDB 86%, #EDFFDB 94%, #FFFFFF 95%, #FFFFFF 103%, #D9E6A7 104%, #D9E6A7 112%, #798B3C 113%, #798B3C 121%, #FFFFFF 122%, #FFFFFF 130%, #E0EAD7 131%, #E0EAD7 140%);background-size: 110px 110px;background-color: #C8D3A7;background-position: 0 0, 55px 55px;",
    "background:linear-gradient(324deg, #232927 4%,   transparent 4%) -70px 43px, linear-gradient( 36deg, #232927 4%,   transparent 4%) 30px 43px, linear-gradient( 72deg, #e3d7bf 8.5%, transparent 8.5%) 30px 43px, linear-gradient(288deg, #e3d7bf 8.5%, transparent 8.5%) -70px 43px, linear-gradient(216deg, #e3d7bf 7.5%, transparent 7.5%) -70px 23px, linear-gradient(144deg, #e3d7bf 7.5%, transparent 7.5%) 30px 23px, linear-gradient(324deg, #232927 4%,   transparent 4%) -20px 93px, linear-gradient( 36deg, #232927 4%,   transparent 4%) 80px 93px, linear-gradient( 72deg, #e3d7bf 8.5%, transparent 8.5%) 80px 93px, linear-gradient(288deg, #e3d7bf 8.5%, transparent 8.5%) -20px 93px, linear-gradient(216deg, #e3d7bf 7.5%, transparent 7.5%) -20px 73px, linear-gradient(144deg, #e3d7bf 7.5%, transparent 7.5%) 80px 73px;background-color: #232927;background-size: 100px 100px;",
    "background:radial-gradient(circle at 50% 59%, #D2CAAB 3%, #364E27 4%, #364E27 11%, rgba(54,78,39,0) 12%, rgba(54,78,39,0)) 50px 0, radial-gradient(circle at 50% 41%, #364E27 3%, #D2CAAB 4%, #D2CAAB 11%, rgba(210,202,171,0) 12%, rgba(210,202,171,0)) 50px 0, radial-gradient(circle at 50% 59%, #D2CAAB 3%, #364E27 4%, #364E27 11%, rgba(54,78,39,0) 12%, rgba(54,78,39,0)) 0 50px, radial-gradient(circle at 50% 41%, #364E27 3%, #D2CAAB 4%, #D2CAAB 11%, rgba(210,202,171,0) 12%, rgba(210,202,171,0)) 0 50px, radial-gradient(circle at 100% 50%, #D2CAAB 16%, rgba(210,202,171,0) 17%),radial-gradient(circle at 0% 50%, #364E27 16%, rgba(54,78,39,0) 17%),radial-gradient(circle at 100% 50%, #D2CAAB 16%, rgba(210,202,171,0) 17%) 50px 50px, radial-gradient(circle at 0% 50%, #364E27 16%, rgba(54,78,39,0) 17%) 50px 50px;background-color:#63773F;background-size:100px 100px;",
    "background:radial-gradient(circle, transparent 20%, slategray 20%, slategray 80%, transparent 80%, transparent),radial-gradient(circle, transparent 20%, slategray 20%, slategray 80%, transparent 80%, transparent) 50px 50px, linear-gradient(#A8B1BB 8px, transparent 8px) 0 -4px, linear-gradient(90deg, #A8B1BB 8px, transparent 8px) -4px 0;background-color: slategray;background-size:100px 100px, 100px 100px, 50px 50px, 50px 50px;",
    "background:radial-gradient(circle at 100% 50%, transparent 20%, rgba(255,255,255,.3) 21%, rgba(255,255,255,.3) 34%, transparent 35%, transparent),radial-gradient(circle at 0% 50%, transparent 20%, rgba(255,255,255,.3) 21%, rgba(255,255,255,.3) 34%, transparent 35%, transparent) 0 -50px;background-color: slategray;background-size:75px 100px;",
    "background-color: #FF7D9D;background-size: 58px 58px;background-position: 0px 2px, 4px 35px, 29px 31px, 33px 6px, 0px 36px, 4px 2px, 29px 6px, 33px 30px;background-image:linear-gradient(335deg, #C90032 23px, transparent 23px),linear-gradient(155deg, #C90032 23px, transparent 23px),linear-gradient(335deg, #C90032 23px, transparent 23px),linear-gradient(155deg, #C90032 23px, transparent 23px),linear-gradient(335deg, #C90032 10px, transparent 10px),linear-gradient(155deg, #C90032 10px, transparent 10px),linear-gradient(335deg, #C90032 10px, transparent 10px),linear-gradient(155deg, #C90032 10px, transparent 10px);",
    "background-color: #6d695c;background-image:repeating-linear-gradient(120deg, rgba(255,255,255,.1), rgba(255,255,255,.1) 1px, transparent 1px, transparent 60px),repeating-linear-gradient(60deg, rgba(255,255,255,.1), rgba(255,255,255,.1) 1px, transparent 1px, transparent 60px),linear-gradient(60deg, rgba(0,0,0,.1) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.1) 75%, rgba(0,0,0,.1)),linear-gradient(120deg, rgba(0,0,0,.1) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.1) 75%, rgba(0,0,0,.1));background-size: 70px 120px;",
    "background:radial-gradient(circle closest-side at 60% 43%, #b03 26%, rgba(187,0,51,0) 27%),radial-gradient(circle closest-side at 40% 43%, #b03 26%, rgba(187,0,51,0) 27%),radial-gradient(circle closest-side at 40% 22%, #d35 45%, rgba(221,51,85,0) 46%),radial-gradient(circle closest-side at 60% 22%, #d35 45%, rgba(221,51,85,0) 46%),radial-gradient(circle closest-side at 50% 35%, #d35 30%, rgba(221,51,85,0) 31%),radial-gradient(circle closest-side at 60% 43%, #b03 26%, rgba(187,0,51,0) 27%) 50px 50px, radial-gradient(circle closest-side at 40% 43%, #b03 26%, rgba(187,0,51,0) 27%) 50px 50px, radial-gradient(circle closest-side at 40% 22%, #d35 45%, rgba(221,51,85,0) 46%) 50px 50px, radial-gradient(circle closest-side at 60% 22%, #d35 45%, rgba(221,51,85,0) 46%) 50px 50px, radial-gradient(circle closest-side at 50% 35%, #d35 30%, rgba(221,51,85,0) 31%) 50px 50px;background-color:#b03;background-size:100px 100px;",
    "background:radial-gradient(black 15%, transparent 16%) 0 0, radial-gradient(black 15%, transparent 16%) 8px 8px, radial-gradient(rgba(255,255,255,.1) 15%, transparent 20%) 0 1px, radial-gradient(rgba(255,255,255,.1) 15%, transparent 20%) 8px 9px;background-color:#282828;background-size:16px 16px;",
    "background:linear-gradient(27deg, #151515 5px, transparent 5px) 0 5px, linear-gradient(207deg, #151515 5px, transparent 5px) 10px 0px, linear-gradient(27deg, #222 5px, transparent 5px) 0px 10px, linear-gradient(207deg, #222 5px, transparent 5px) 10px 5px, linear-gradient(90deg, #1b1b1b 10px, transparent 10px),linear-gradient(#1d1d1d 25%, #1a1a1a 25%, #1a1a1a 50%, transparent 50%, transparent 75%, #242424 75%, #242424);background-color: #131313;background-size: 20px 20px;",
    "background:radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.15) 30%, rgba(255,255,255,.3) 32%, rgba(255,255,255,0) 33%) 0 0, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.1) 11%, rgba(255,255,255,.3) 13%, rgba(255,255,255,0) 14%) 0 0, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.2) 17%, rgba(255,255,255,.43) 19%, rgba(255,255,255,0) 20%) 0 110px, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.2) 11%, rgba(255,255,255,.4) 13%, rgba(255,255,255,0) 14%) -130px -170px, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.2) 11%, rgba(255,255,255,.4) 13%, rgba(255,255,255,0) 14%) 130px 370px, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.1) 11%, rgba(255,255,255,.2) 13%, rgba(255,255,255,0) 14%) 0 0, linear-gradient(45deg, #343702 0%, #184500 20%, #187546 30%, #006782 40%, #0b1284 50%, #760ea1 60%, #83096e 70%, #840b2a 80%, #b13e12 90%, #e27412 100%);background-size: 470px 470px, 970px 970px, 410px 410px, 610px 610px, 530px 530px, 730px 730px, 100% 100%;background-color: #840b2a;",
    "background-color:white;background-image:radial-gradient(midnightblue 9px, transparent 10px),repeating-radial-gradient(midnightblue 0, midnightblue 4px, transparent 5px, transparent 20px, midnightblue 21px, midnightblue 25px, transparent 26px, transparent 50px);background-size: 30px 30px, 90px 90px;background-position: 0 0;",
    "background-color:black;background-image:radial-gradient(white, rgba(255,255,255,.2) 2px, transparent 40px),radial-gradient(white, rgba(255,255,255,.15) 1px, transparent 30px),radial-gradient(white, rgba(255,255,255,.1) 2px, transparent 40px),radial-gradient(rgba(255,255,255,.4), rgba(255,255,255,.1) 2px, transparent 30px);background-size: 550px 550px, 350px 350px, 250px 250px, 150px 150px;background-position: 0 0, 40px 60px, 130px 270px, 70px 100px;",
    "background:radial-gradient(hsl(0, 100%, 27%) 4%, hsl(0, 100%, 18%) 9%, hsla(0, 100%, 20%, 0) 9%) 0 0, radial-gradient(hsl(0, 100%, 27%) 4%, hsl(0, 100%, 18%) 8%, hsla(0, 100%, 20%, 0) 10%) 50px 50px, radial-gradient(hsla(0, 100%, 30%, 0.8) 20%, hsla(0, 100%, 20%, 0)) 50px 0, radial-gradient(hsla(0, 100%, 30%, 0.8) 20%, hsla(0, 100%, 20%, 0)) 0 50px, radial-gradient(hsla(0, 100%, 20%, 1) 35%, hsla(0, 100%, 20%, 0) 60%) 50px 0, radial-gradient(hsla(0, 100%, 20%, 1) 35%, hsla(0, 100%, 20%, 0) 60%) 100px 50px, radial-gradient(hsla(0, 100%, 15%, 0.7), hsla(0, 100%, 20%, 0)) 0 0, radial-gradient(hsla(0, 100%, 15%, 0.7), hsla(0, 100%, 20%, 0)) 50px 50px, linear-gradient(45deg, hsla(0, 100%, 20%, 0) 49%, hsla(0, 100%, 0%, 1) 50%, hsla(0, 100%, 20%, 0) 70%) 0 0, linear-gradient(-45deg, hsla(0, 100%, 20%, 0) 49%, hsla(0, 100%, 0%, 1) 50%, hsla(0, 100%, 20%, 0) 70%) 0 0;background-color: #300;background-size: 100px 100px;",
    "background:linear-gradient(135deg, #708090 21px, #d9ecff 22px, #d9ecff 24px, transparent 24px, transparent 67px, #d9ecff 67px, #d9ecff 69px, transparent 69px),linear-gradient(225deg, #708090 21px, #d9ecff 22px, #d9ecff 24px, transparent 24px, transparent 67px, #d9ecff 67px, #d9ecff 69px, transparent 69px)0 64px;background-color:#708090;background-size: 64px 128px;",
    "background:linear-gradient(135deg, #ECEDDC 25%, transparent 25%) -50px 0, linear-gradient(225deg, #ECEDDC 25%, transparent 25%) -50px 0, linear-gradient(315deg, #ECEDDC 25%, transparent 25%),linear-gradient(45deg, #ECEDDC 25%, transparent 25%);background-size: 100px 100px;background-color: #EC173A;",
    "background:linear-gradient(45deg, #92baac 45px, transparent 45px)64px 64px, linear-gradient(45deg, #92baac 45px, transparent 45px,transparent 91px, #e1ebbd 91px, #e1ebbd 135px, transparent 135px),linear-gradient(-45deg, #92baac 23px, transparent 23px, transparent 68px,#92baac 68px,#92baac 113px,transparent 113px,transparent 158px,#92baac 158px);background-color:#e1ebbd;background-size: 128px 128px;",
    "background:linear-gradient(63deg, #999 23%, transparent 23%) 7px 0,linear-gradient(63deg, transparent 74%, #999 78%),linear-gradient(63deg, transparent 34%, #999 38%, #999 58%, transparent 62%),#444;background-size: 16px 48px;",
    "background:#36c;background:linear-gradient(115deg, transparent 75%, rgba(255,255,255,.8) 75%) 0 0,linear-gradient(245deg, transparent 75%, rgba(255,255,255,.8) 75%) 0 0,linear-gradient(115deg, transparent 75%, rgba(255,255,255,.8) 75%) 7px -15px,linear-gradient(245deg, transparent 75%, rgba(255,255,255,.8) 75%) 7px -15px,#36c;background-size: 15px 30px;",
    "background:radial-gradient(circle at 0% 50%, rgba(96, 16, 48, 0) 9px, #613 10px, rgba(96, 16, 48, 0) 11px) 0px 10px,radial-gradient(at 100% 100%,rgba(96, 16, 48, 0) 9px, #613 10px, rgba(96, 16, 48, 0) 11px),#8a3;background-size: 20px 20px;",
    "background-image:linear-gradient(to top, #a18cd1 0%, #fbc2eb 100%)",
    "background-image:linear-gradient(to top, #fbc2eb 0%, #a6c1ee 100%)",
    "background-image:linear-gradient(120deg, #a6c0fe 0%, #f68084 100%)",
    "background-image:linear-gradient(120deg, #e0c3fc 0%, #8ec5fc 100%)",
    "background-image:linear-gradient(to right, #fa709a 0%, #fee140 100%)",
    "background-image:linear-gradient(to top, #30cfd0 0%, #330867 100%)",
    "background-image:linear-gradient(to top, #a8edea 0%, #fed6e3 100%)",
    "background-image:linear-gradient(to top, #d299c2 0%, #fef9d7 100%)",
    "background-image:linear-gradient(to top, #fddb92 0%, #d1fdff 100%)",
    "background-image:linear-gradient(to top, #9890e3 0%, #b1f4cf 100%)",
    "background-image:linear-gradient(to top, #96fbc4 0%, #f9f586 100%)",
    "background-image:linear-gradient(to right, #eea2a2 0%, #bbc1bf 19%, #57c6e1 42%, #b49fda 79%, #7ac5d8 100%)",
    "background-image:linear-gradient(to top, #9795f0 0%, #fbc8d4 100%)",
    "background-image:linear-gradient(to top, #3f51b1 0%, #5a55ae 13%, #7b5fac 25%, #8f6aae 38%, #a86aa4 50%, #cc6b8e 62%, #f18271 75%, #f3a469 87%, #f7c978 100%)",
    "background-image:linear-gradient(to top, #f43b47 0%, #453a94 100%)",
    "background-image:linear-gradient(to top, #88d3ce 0%, #6e45e2 100%)",
    "background-image:linear-gradient(to top, #d9afd9 0%, #97d9e1 100%)",
    "background-image:linear-gradient(-20deg, #b721ff 0%, #21d4fd 100%)",
    "background-image:linear-gradient(60deg, #abecd6 0%, #fbed96 100%)",
    "background-image:linear-gradient(to top, #3b41c5 0%, #a981bb 49%, #ffc8a9 100%)",
    "background-image:linear-gradient(to top, #0fd850 0%, #f9f047 100%)",
    "background-image:linear-gradient(to top, #d5dee7 0%, #ffafbd 0%, #c9ffbf 100%)",
    "background-image:linear-gradient(to top, #65bd60 0%, #5ac1a8 25%, #3ec6ed 50%, #b7ddb7 75%, #fef381 100%)",
    "background-image:linear-gradient(to top, #50cc7f 0%, #f5d100 100%)",
    "background-image:linear-gradient(to top, #df89b5 0%, #bfd9fe 100%)",
    "background-image:linear-gradient(to top, #e14fad 0%, #f9d423 100%)",
    "background-image:linear-gradient(to right, #ec77ab 0%, #7873f5 100%)",
    "background-image:linear-gradient(-225deg, #2CD8D5 0%, #C5C1FF 56%, #FFBAC3 100%)",
    "background-image:linear-gradient(-225deg, #5271C4 0%, #B19FFF 48%, #ECA1FE 100%)",
    "background-image:linear-gradient(-225deg, #FF3CAC 0%, #562B7C 52%, #2B86C5 100%)",
    "background-image:linear-gradient(-225deg, #69EACB 0%, #EACCF8 48%, #6654F1 100%)",
    "background-image:linear-gradient(-225deg, #231557 0%, #44107A 29%, #FF1361 67%, #FFF800 100%)"
];

/**
 * 「扩展经典」12 款，顺序与 preview.png 里 4x3 的色卡一一对应（从左到右、从上到下）。
 * 这些不是 SiYuan 原版数据，而是把预览图的手绘 shader 精确翻译成 CSS background 声明，
 * 让预览图里看到的每一张都能真正选到。格式与 CLASSIC_BGS 一致：不含 url(、双引号、
 * 反斜杠与换行，可直接写入 title-img 属性并放进 style。
 * 编号 01-12 依次对应色卡：
 *   01 紫→粉对角渐变   02 蓝→青绿水平渐变 03 淡紫斜条纹   04 橙黄径向渐变
 *   05 蓝白棋盘格       06 粉色圆点阵列     07 蓝粉正弦条纹 08 绿色细网格
 *   09 青白径向渐变     10 绿→蓝垂直渐变   11 橙粉斜向波纹 12 蓝紫渐变＋白细斜纹
 * 数组内保持纯字符串字面量，便于测试脚本用 JSON.parse 精确读取。
 */
const PREVIEW_BGS = [
    "background:linear-gradient(135deg, #7c5cd6, #fbc2eb);",
    "background:linear-gradient(90deg, #3498db, #87ecd6);",
    "background:repeating-linear-gradient(45deg, #e1e6f6 0 10px, #ffffff 10px 20px);",
    "background:radial-gradient(circle at 50% 50%, #ff9966, #ffe08a);",
    "background:conic-gradient(#cee2f4 25%, #f6faff 0 50%, #cee2f4 0 75%, #f6faff 0);background-size:36px 36px;",
    "background:radial-gradient(circle at 12px 12px, #f4acc4 5px, #fdf0f6 5px);background-size:24px 24px;",
    "background:linear-gradient(90deg, #bc96c2 0%, #78c9ff 17%, #bc96c2 33%, #ff6384 50%, #bc96c2 67%, #78c9ff 83%, #bc96c2 100%);",
    "background:linear-gradient(#97d0ba 2px, transparent 2px),linear-gradient(90deg, #97d0ba 2px, transparent 2px),#effaf4;background-size:22px 22px;",
    "background:radial-gradient(circle at 50% 50%, #ecfcfa, #56beca);",
    "background:linear-gradient(180deg, #a8e6aa, #5a82dc);",
    "background:repeating-linear-gradient(45deg, #ffd6a5 0, #ec8ea8 35px, #ffd6a5 70px);",
    "background:repeating-linear-gradient(45deg, rgba(255,255,255,0.55) 0 1.4px, transparent 1.4px 12.7px),linear-gradient(90deg, #6c7ae0, #d6a8f0);"
];

// 统一索引空间：0-73 为原版官方经典，74-85 为扩展经典。卡片 data-index 与随机共用。
const ALL_BGS = CLASSIC_BGS.concat(PREVIEW_BGS);

const CONFIG_FILE = "config.json";
// 骰子随机的四种来源模式。official 为默认，保持思源原生行为不变。
const RANDOM_MODES = ["mixed", "official", "officialClassic", "extendedClassic"];
const RANDOM_MODE_LABELS = {
    mixed: "randomModeMixed",
    official: "randomModeOfficial",
    officialClassic: "randomModeOfficialClassic",
    extendedClassic: "randomModeExtendedClassic",
};
// manifest.json 读取失败时的兜底（3.8.x 内置封面为 72 张 webp）
const OFFICIAL_COVER_FALLBACK = 72;
const DEFAULTS = {
    showInGallery: true,
    showToolbarButton: true,
    randomMode: "official",
};
const normalizeMode = value => RANDOM_MODES.includes(value) ? value : "official";

// 官方 openBuiltInPicker 会为该 dialog 设置 data-key，锁屏壁纸图库没有，借此精确区分
const GALLERY_DIALOG_KEY = "dialog-backgroundrandom";
const CATEGORY = "__classic_titleimg__";
const PREVIEW_CATEGORY = "__classic_titleimg_preview__";
const CLASS_TAB = "cti-classic-tab";
const CLASS_CARD = "cti-classic-card";
const CLASS_TOOLBAR = "cti-classic-toolbar";
const CLASS_GROUP_LABEL = "cti-group-label";
const TRANSPARENT_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

// i18n 文件未加载或缺少键时的中文兜底，避免界面出现 undefined
const I18N_FALLBACK = {
    classicTab: "官方经典",
    previewTab: "扩展经典",
    pickerTitle: "经典题头图（官方经典 · 扩展经典）",
    pickerHint: "前 74 款是从 v3.7.1 完整保留下来的 CSS 渐变与纹理（官方经典）；后 12 款是本插件原创的扩展样式（扩展经典）。点击即可应用到当前文档的题头图，新版图片图库不受影响。",
    cardLabel: "官方经典",
    previewCardLabel: "扩展经典",
    groupClassic: "v3.7.1 官方经典 · 74 款",
    groupPreview: "扩展经典 · 12 款（本插件新增）",
    toolbarTip: "经典题头图",
    noDocument: "未找到当前文档，请先打开一个文档再选择题头图",
    setGallery: "在新版图库中显示「官方经典」「扩展经典」分类",
    setGalleryDesc: "点击题头图上的「内置」按钮后，图库顶部会多出「官方经典」和「扩展经典」两个分类。官方图片分类与上传流程完全不变。",
    setToolbar: "在题头图工具栏显示经典题头图按钮",
    setToolbarDesc: "在题头图悬浮工具栏上增加一个按钮，可以直接打开图案选择器，内含 74 款官方经典与 12 款扩展经典。",
    setRandom: "「随机」按钮的题头图来源",
    setRandomDesc: "选择点击题头图上骰子按钮时随机抽取的范围。混合模式按各来源的可选题头图数量加权；「仅官方图片」完全交给思源原生处理。",
    randomModeMixed: "混合：官方图片 + 官方经典 + 扩展经典",
    randomModeOfficial: "仅官方图片（原生行为）",
    randomModeOfficialClassic: "仅官方经典（74 款）",
    randomModeExtendedClassic: "仅扩展经典（12 款）",
};

const t = (plugin, key) => plugin.i18n?.[key] ?? I18N_FALLBACK[key] ?? key;

const escapeHtml = (value) => String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** 优先使用 SiYuan 自带图标，避免自行引入 SVG */
const pickIcon = () => {
    for (const id of ["iconPaintRoller", "iconPaintBucket", "iconTheme", "iconImage"]) {
        if (document.getElementById(id)) {
            return id;
        }
    }
    return "iconImage";
};

module.exports = class ClassicTitleImgPlugin extends Plugin {
    async onload() {
        let saved = null;
        try {
            saved = await this.loadData(CONFIG_FILE);
        } catch (error) {
            console.warn("[classic-titleimg] 读取配置失败，使用默认值", error);
        }
        const savedConfig = saved && typeof saved === "object" ? saved : {};
        this.config = Object.assign({}, DEFAULTS, savedConfig);
        // 兼容 1.0.x 的布尔开关 randomUsesClassic：开 -> 仅官方经典，关 -> 仅官方图片。
        // 必须依据「原始存档」判断，因为 DEFAULTS 里已经带有 randomMode 默认值。
        if (!RANDOM_MODES.includes(savedConfig.randomMode) && "randomUsesClassic" in savedConfig) {
            this.config.randomMode = savedConfig.randomUsesClassic === true ? "officialClassic" : "official";
            delete this.config.randomUsesClassic;
            void this.saveData?.(CONFIG_FILE, this.config);
        }
        this.officialCoverCount = OFFICIAL_COVER_FALLBACK;
        this.iconId = pickIcon();
        this.lastBackgroundEl = null;
        this.pickerDialog = null;

        void this.loadOfficialCoverCount();
        this.buildSetting();
        this.bindEvents();

        // onload 阶段布局可能尚未就绪，onLayoutReady 会再扫描一次
        this.injectAll();
        this.scanGalleryTabs();
    }

    onLayoutReady() {
        this.injectAll();
    }

    /** 混合模式按条目数加权，需要知道官方封面图的实际数量 */
    async loadOfficialCoverCount() {
        if (typeof fetch !== "function") {
            return;
        }
        try {
            const response = await fetch("/appearance/covers/manifest.json");
            if (!response?.ok) {
                return;
            }
            const covers = await response.json();
            if (Array.isArray(covers) && covers.length > 0) {
                this.officialCoverCount = covers.length;
            }
        } catch (error) {
            // 读取失败时静默使用兜底值，不影响随机功能
        }
    }

    /**
     * 返回统一索引空间（0-85）里的下标；null 表示不拦截、交给思源原生处理。
     * random 参数便于测试注入固定序列。
     */
    pickRandomIndex(mode, random = Math.random) {
        const normalized = normalizeMode(mode);
        if (normalized === "official") {
            return null;
        }
        if (normalized === "officialClassic") {
            return Math.floor(random() * CLASSIC_BGS.length);
        }
        if (normalized === "extendedClassic") {
            return CLASSIC_BGS.length + Math.floor(random() * PREVIEW_BGS.length);
        }
        // mixed：三个来源按可选题头图数量加权，让每一张图被抽中的概率相同
        const officialCount = Math.max(0, this.officialCoverCount || OFFICIAL_COVER_FALLBACK);
        const classicCount = CLASSIC_BGS.length;
        const extendedCount = PREVIEW_BGS.length;
        const pick = random() * (officialCount + classicCount + extendedCount);
        if (pick < officialCount) {
            return null;
        }
        if (pick < officialCount + classicCount) {
            return Math.floor(random() * classicCount);
        }
        return classicCount + Math.floor(random() * extendedCount);
    }

    onunload() {
        this.observer?.disconnect();
        this.classObserver?.disconnect();
        if (this.onClickCapture) {
            document.removeEventListener("click", this.onClickCapture, true);
        }
        // 先停掉观察者再还原，避免还原动作再次触发同步
        this.restoreDiceOrder();
        document.querySelectorAll("." + CLASS_TOOLBAR).forEach(element => element.remove());
        document.querySelectorAll("." + CLASS_TAB).forEach(element => element.remove());
        if (this.pickerDialog?.element?.isConnected) {
            this.pickerDialog.destroy();
        }
        this.pickerDialog = null;
        this.lastBackgroundEl = null;
    }

    buildSetting() {
        this.setting = new Setting({width: "720px", height: "70vh"});
        const addSwitch = (key, titleKey, descKey) => {
            this.setting.addItem({
                title: t(this, titleKey),
                description: t(this, descKey),
                direction: "column",
                createActionElement: () => {
                    const input = document.createElement("input");
                    input.className = "b3-switch fn__flex-center";
                    input.type = "checkbox";
                    input.checked = Boolean(this.config[key]);
                    input.addEventListener("change", () => {
                        this.config[key] = input.checked;
                        void this.saveData(CONFIG_FILE, this.config);
                        this.onConfigChanged(key);
                    });
                    return input;
                },
            });
        };
        addSwitch("showInGallery", "setGallery", "setGalleryDesc");
        addSwitch("showToolbarButton", "setToolbar", "setToolbarDesc");

        this.setting.addItem({
            title: t(this, "setRandom"),
            description: t(this, "setRandomDesc"),
            direction: "column",
            createActionElement: () => {
                const select = document.createElement("select");
                select.className = "b3-select fn__flex-center fn__size200";
                for (const mode of RANDOM_MODES) {
                    const option = document.createElement("option");
                    option.value = mode;
                    option.textContent = t(this, RANDOM_MODE_LABELS[mode]);
                    select.appendChild(option);
                }
                select.value = normalizeMode(this.config.randomMode);
                select.addEventListener("change", () => {
                    this.config.randomMode = normalizeMode(select.value);
                    void this.saveData(CONFIG_FILE, this.config);
                    this.onConfigChanged("randomMode");
                });
                return select;
            },
        });
    }

    onConfigChanged(key) {
        if (key === "showToolbarButton") {
            if (this.config[key]) {
                this.injectAll();
            } else {
                document.querySelectorAll("." + CLASS_TOOLBAR).forEach(element => element.remove());
            }
        } else if (key === "showInGallery") {
            if (this.config[key]) {
                this.scanGalleryTabs();
            } else {
                document.querySelectorAll("." + CLASS_TAB).forEach(element => {
                    // 若停留在经典分类，先切回「全部」，避免留下无法返回的空卡片区
                    if (element.classList.contains("b3-chip--current")) {
                        element.parentElement?.querySelector('.b3-chip[data-category="all"]')?.click();
                    }
                    element.remove();
                });
            }
        }
    }

    bindEvents() {
        // 捕获阶段：记录目标编辑器，并在必要时拦截官方的随机按钮
        this.onClickCapture = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) {
                return;
            }
            const backgroundEl = target.closest(".protyle-background");
            if (backgroundEl) {
                this.lastBackgroundEl = backgroundEl;
            }

            if (target.closest("." + CLASS_TOOLBAR)) {
                event.preventDefault();
                event.stopPropagation();
                window.siyuan.menus?.menu?.remove?.();
                this.openPicker(backgroundEl || this.lastBackgroundEl);
                return;
            }

            if (target.closest('[data-type="random-cover"]')) {
                const index = this.pickRandomIndex(this.config.randomMode);
                // null 表示抽中官方图片（或模式为「仅官方图片」）：不拦截，交回思源原生随机
                if (index !== null) {
                    event.preventDefault();
                    event.stopPropagation();
                    window.siyuan.menus?.menu?.remove?.();
                    this.applyToBackground(index, backgroundEl || this.lastBackgroundEl);
                }
            }
        };
        document.addEventListener("click", this.onClickCapture, true);

        // 编辑器与 dialog 都是动态创建的，统一用 MutationObserver 挂接
        this.observer = new MutationObserver(records => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (!(node instanceof Element)) {
                        continue;
                    }
                    // 编辑过程中 DOM 变化非常频繁，先排除与目标结构无关的节点
                    if (!node.matches(".protyle-background, .b3-cover__tabs") &&
                        !node.querySelector(".protyle-background, .b3-cover__tabs")) {
                        continue;
                    }
                    if (node.matches(".protyle-background")) {
                        this.injectToolbar(node);
                        this.syncDiceOrder(node);
                    }
                    node.querySelectorAll?.(".protyle-background").forEach(element => {
                        this.injectToolbar(element);
                        this.syncDiceOrder(element);
                    });
                    this.tryInjectGalleryTab(node);
                }
            }
        });
        this.observer.observe(document.body, {childList: true, subtree: true});

        // Background.render() 只是切换「拖动位置」按钮的 fn__none（不新增节点），
        // 因此单独监听 class 变化，在图片题头图出现的同一轮微任务内把骰子归位。
        // 过滤到 data-type="position"，编辑时的高频 class 变化只做一次 matches 判断即被丢弃。
        this.classObserver = new MutationObserver(records => {
            const backgrounds = new Set();
            for (const record of records) {
                const target = record.target;
                if (target instanceof Element && target.matches?.('[data-type="position"]')) {
                    const backgroundEl = target.closest(".protyle-background");
                    if (backgroundEl) {
                        backgrounds.add(backgroundEl);
                    }
                }
            }
            backgrounds.forEach(element => this.syncDiceOrder(element));
        });
        this.classObserver.observe(document.body, {
            subtree: true,
            attributes: true,
            attributeFilter: ["class"],
        });
    }

    /**
     * 让骰子在「图片题头图」和「CSS 题头图」两种状态下停在同一屏幕位置。
     *
     * .protyle-icons 是 right:8px 右对齐的，视觉顺序 == DOM 顺序，最右侧固定是「删除」。
     * 思源原生顺序为 ... random-cover, position, remove；position（拖动位置）默认带
     * fn__none，只有 title-img 含 url( 时才由 Background.render() 显示。它一出现就把
     * 骰子往左挤一格：连续随机时，上一秒还在骰子上的指针，下一秒点到的就是拖动按钮。
     * 把骰子移到 position 之后（仍紧邻 remove），两种状态下它都是倒数第二个可见按钮。
     */
    syncDiceOrder(backgroundEl) {
        const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
        if (!icons) {
            return;
        }
        const dice = icons.querySelector('[data-type="random-cover"]');
        const position = icons.querySelector('[data-type="position"]');
        if (!dice || !position || position.classList.contains("fn__none")) {
            // 拖动按钮隐藏时，原生顺序下骰子本来就在倒数第二位，无需改动
            return;
        }
        if (position.nextElementSibling !== dice) {
            position.after(dice);
        }
    }

    /** 卸载时把骰子放回思源原生位置，不留残余 DOM 改动 */
    restoreDiceOrder() {
        document.querySelectorAll(".protyle-background").forEach(backgroundEl => {
            const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
            const dice = icons?.querySelector('[data-type="random-cover"]');
            const position = icons?.querySelector('[data-type="position"]');
            if (icons && dice && position && position.nextElementSibling === dice) {
                icons.insertBefore(dice, position);
            }
        });
    }

    /** 在题头图悬浮工具栏的「内置」图标后插入一个入口 */
    injectToolbar(backgroundEl) {
        if (!this.config.showToolbarButton) {
            return;
        }
        const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
        if (!icons || icons.querySelector("." + CLASS_TOOLBAR)) {
            return;
        }
        const button = document.createElement("span");
        button.className = "protyle-icon ariaLabel " + CLASS_TOOLBAR;
        button.setAttribute("data-type", "cti-classic");
        button.setAttribute("aria-label", t(this, "toolbarTip"));
        button.innerHTML = `<svg><use xlink:href="#${this.iconId}"></use></svg>`;
        const anchor = icons.querySelector('[data-type="show-random"]');
        if (anchor) {
            anchor.after(button);
        } else {
            // 没有「内置」图标时插在骰子左侧，避免占用骰子右侧的固定位置
            icons.insertBefore(button, icons.querySelector('[data-type="random-cover"]'));
        }
    }

    injectAll() {
        // 骰子归位与「是否显示工具栏按钮」无关，即使那个开关关掉也要执行
        document.querySelectorAll(".protyle-background").forEach(element => {
            this.injectToolbar(element);
            this.syncDiceOrder(element);
        });
    }

    scanGalleryTabs() {
        if (!this.config.showInGallery) {
            return;
        }
        document.querySelectorAll(`[data-key="${GALLERY_DIALOG_KEY}"] .b3-cover__tabs`).forEach(tabs => {
            this.injectGalleryTab(tabs, tabs.closest("[data-key]"));
        });
    }

    tryInjectGalleryTab(node) {
        if (!this.config.showInGallery) {
            return;
        }
        const tabsList = [];
        if (node.matches?.(".b3-cover__tabs")) {
            tabsList.push(node);
        }
        node.querySelectorAll?.(".b3-cover__tabs").forEach(element => tabsList.push(element));
        for (const tabs of tabsList) {
            const dialogEl = tabs.closest("[data-key]");
            if (!dialogEl || dialogEl.dataset.key !== GALLERY_DIALOG_KEY) {
                continue;
            }
            if (!tabs.querySelector("." + CLASS_TAB)) {
                this.injectGalleryTab(tabs, dialogEl);
            }
        }
    }

    injectGalleryTab(tabs, dialogEl) {
        // 两个分类共用 CLASS_TAB，便于卸载 / 关闭设置时一次性清理；靠 data-category 区分数据来源
        const specs = [
            {category: CATEGORY, label: t(this, "classicTab"), list: CLASSIC_BGS, offset: 0, labelKey: "cardLabel"},
            {category: PREVIEW_CATEGORY, label: t(this, "previewTab"), list: PREVIEW_BGS, offset: CLASSIC_BGS.length, labelKey: "previewCardLabel"},
        ];
        for (const spec of specs) {
            const chip = document.createElement("span");
            chip.className = "b3-chip b3-chip--hover " + CLASS_TAB;
            chip.setAttribute("role", "button");
            chip.setAttribute("tabindex", "0");
            chip.setAttribute("aria-pressed", "false");
            chip.dataset.category = spec.category;
            chip.textContent = spec.label;
            // 阻止冒泡到官方 body 的 click 监听，否则它会用空分类覆盖我们渲染的卡片
            chip.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();
                this.renderCards(dialogEl, tabs, chip, spec.list, spec.offset, spec.labelKey);
            });
            tabs.appendChild(chip);
        }

        const cards = dialogEl.querySelector(".b3-cover__cards");
        if (cards && !cards.dataset.ctiBound) {
            cards.dataset.ctiBound = "1";
            cards.addEventListener("click", event => {
                const card = event.target.closest?.("." + CLASS_CARD);
                if (!card || !cards.contains(card)) {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
                this.applyToBackground(Number(card.dataset.index), this.resolveBackground(dialogEl));
                this.closeDialog(dialogEl);
            });
        }
    }

    renderCards(dialogEl, tabs, chip, list, offset, labelKey) {
        tabs.querySelectorAll(".b3-chip--current").forEach(element => {
            element.classList.remove("b3-chip--current");
            element.setAttribute("aria-pressed", "false");
        });
        chip.classList.add("b3-chip--current");
        chip.setAttribute("aria-pressed", "true");
        const cards = dialogEl.querySelector(".b3-cover__cards");
        if (!cards) {
            return;
        }
        cards.innerHTML = this.buildCardsHtml(list, offset, labelKey);
        cards.scrollTop = 0;
    }

    buildCardsHtml(list = ALL_BGS, offset = 0, labelKey = "cardLabel") {
        const label = escapeHtml(t(this, labelKey));
        return list.map((css, index) =>
            `<div class="b3-card ${CLASS_CARD}" data-index="${offset + index}" role="button" tabindex="0" aria-label="${label} ${offset + index + 1}" style="height:128px;${escapeHtml(css)}"></div>`
        ).join("");
    }

    /** 独立选择器：74 款原版 + 分组标题 + 12 款扩展经典 */
    buildPickerHtml() {
        return `<div class="${CLASS_GROUP_LABEL}">${escapeHtml(t(this, "groupClassic"))}</div>` +
            this.buildCardsHtml(CLASSIC_BGS, 0, "cardLabel") +
            `<div class="${CLASS_GROUP_LABEL}">${escapeHtml(t(this, "groupPreview"))}</div>` +
            this.buildCardsHtml(PREVIEW_BGS, CLASSIC_BGS.length, "previewCardLabel");
    }

    /** 独立选择器：复刻 v3.7.1 的 b3-cards 网格 */
    openPicker(backgroundEl) {
        const target = backgroundEl || this.lastBackgroundEl;
        if (!target) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        const dialog = new Dialog({
            title: t(this, "pickerTitle"),
            content: `<div class="cti-picker">
    <div class="b3-label__text">${escapeHtml(t(this, "pickerHint"))}</div>
    <div class="b3-cards cti-cards">${this.buildPickerHtml()}</div>
</div>`,
            width: "912px",
            height: "70vh",
        });
        dialog.element.setAttribute("data-key", "cti-classic-picker");
        this.pickerDialog = dialog;

        const body = dialog.element.querySelector(".b3-dialog__body");
        body.addEventListener("click", event => {
            const card = event.target.closest?.("." + CLASS_CARD);
            if (!card || !body.contains(card)) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            this.applyToBackground(Number(card.dataset.index), target);
            dialog.destroy();
        });
        body.addEventListener("keydown", event => {
            if (event.isComposing || (event.key !== "Enter" && event.key !== " ")) {
                return;
            }
            const card = event.target.closest?.("." + CLASS_CARD);
            if (card) {
                event.preventDefault();
                card.click();
            }
        });
    }

    resolveBackground(dialogEl) {
        if (this.lastBackgroundEl?.isConnected) {
            return this.lastBackgroundEl;
        }
        const oid = dialogEl?.dataset?.popoverOid;
        if (oid) {
            const popoverEl = document.querySelector(`.protyle-background[data-node-id="${CSS.escape(oid)}"]`);
            if (popoverEl) {
                return popoverEl;
            }
        }
        return document.querySelector(".protyle-background[data-node-id]");
    }

    /**
     * getAllEditor() 返回的是 Protyle 包装实例，background / block 挂在其 .protyle（IProtyle）上；
     * 部分场景也可能直接给出 IProtyle，这里统一归一化，避免依赖单一形态。
     */
    findEditor(backgroundEl) {
        const entries = (getAllEditor?.() || []).map(item => {
            const scope = item?.protyle || item;
            return {
                background: scope?.background,
                rootID: scope?.block?.rootID,
            };
        });
        return entries.find(entry => entry.background?.element === backgroundEl) ||
            entries.find(entry => entry.background?.element?.contains?.(backgroundEl)) || null;
    }

    /** 与官方 Background.openBuiltInPicker 相同的写入链路 */
    applyToBackground(index, backgroundEl) {
        const css = ALL_BGS[index];
        if (!css) {
            return;
        }
        const target = backgroundEl || this.resolveBackground();
        if (!target) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        const editor = this.findEditor(target);
        if (editor?.background && editor?.rootID) {
            const background = editor.background;
            background.ial = background.ial || {};
            background.ial["title-img"] = css;
            background.render(background.ial, editor.rootID);
            fetchPost("/api/attr/setBlockAttrs", {
                id: editor.rootID,
                attrs: {"title-img": css},
            });
            return;
        }
        // 极端场景（浮窗、特殊标签页）拿不到 Protyle 实例时，退化为直接更新 DOM
        const rootID = target.dataset.nodeId;
        if (!rootID) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        this.applyDom(target, css);
        fetchPost("/api/attr/setBlockAttrs", {id: rootID, attrs: {"title-img": css}});
    }

    applyDom(backgroundEl, css) {
        const img = backgroundEl.querySelector(".protyle-background__img > img");
        if (!img) {
            return;
        }
        img.setAttribute("style", css);
        img.setAttribute("src", TRANSPARENT_PNG);
        img.style.objectPosition = "";
        backgroundEl.querySelector('.protyle-background__action [data-type="random"]')?.classList.add("fn__none");
        backgroundEl.querySelector('[data-type="position"]')?.classList.add("fn__none");
        backgroundEl.querySelector(".protyle-background__img")?.classList.remove("fn__none");
    }

    closeDialog(dialogEl) {
        const instance = (window.siyuan.dialogs || []).find(item => item.element === dialogEl);
        if (instance) {
            instance.destroy();
        } else {
            dialogEl.querySelector(".b3-dialog__close")?.click();
        }
    }
};
