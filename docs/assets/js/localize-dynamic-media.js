/* Keep public dynamic content synchronized while loading copied media from this site. */
(function () {
  "use strict";
  const media = {
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/35061D71-F308-487A-B0BB-4AE468AAB88B.png": "assets/public-media/4a8f540e552798ddc63cd72c.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/842337F2-6C59-45EC-BB6F-E3BD709953D5.png": "assets/public-media/1375a6e0d3a8eb8fc77818b8.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/Boneshakers%20Motorcycle%20Riders%20Poster.png": "assets/public-media/66142ed3d2b644cfdb3d6878.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/IMG_3999.jpeg/:/": "assets/public-media/b51d452767f1033bf7cec56e.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/Neptune%202026.png/:/rs=w:984,h:1476": "assets/public-media/4874f0ee2f657aef2a0a66c6.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/Pete%20Store.jpg/:/": "assets/public-media/b6e89173a86496966263437a.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/Viking%20Bag.png/:/rs=w:1160,h:846": "assets/public-media/a9da2b640ae5fb47b9183371.png",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/boujiee-dogs-cocktails-sponsor-logo-transparen.png": "assets/public-media/e4ccd3ca443eca7cf262f8e1.png",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/boujiee-dogs-cocktails-sponsor-logo-transparen.png/:/rs=w:984,h:984": "assets/public-media/e4ccd3ca443eca7cf262f8e1.png",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/bssc-charter-2005.png": "assets/public-media/b8e0c8537529534af78de1ad.jpg",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/courthouse-horizons-sponsor-logo-transparent.png": "assets/public-media/72ab4181d4cc1e20c6ae7215.png",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/courthouse-horizons-sponsor-logo-transparent.png/:/": "assets/public-media/72ab4181d4cc1e20c6ae7215.png",
  "https://img1.wsimg.com/isteam/ip/6b7b89b2-dd4f-422d-8d29-7971f64bd923/exec-13278bdb-8b1d-45c4-9102-823b904f9610.png": "assets/public-media/1545bb05239c6df1ba9c79e6.jpg",
  "https://img1.wsimg.com/isteam/ip/8b5a4298-03fa-4259-ad76-f54c59332507/White%20and%20black%20bub%20chev-01.png/:/rs=w:428,h:315,cg:true,m/cr=w:428,h:315/qt=q:95": "assets/public-media/d39008e44349296738f87d44.png",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/06C3F13A-94D6-4B7B-9C62-41DF884463B2.png/:/rs=w:984,h:1476": "assets/public-media/4ba933731c4ae68e1f5d83fb.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/168B4803-5BE0-452A-99A9-284C41648CBF.png/:/rs=w:984,h:984": "assets/public-media/991d2fdb3c59141ed51692da.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/178F4191-4C18-491F-B42B-BC52FB4D18BF.png/:/rs=w:984,h:1476": "assets/public-media/4082ee9c05ee58ce7ef9a100.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/1FF6C6E6-E9C3-4D6B-8675-09EEF8C26AD5.png": "assets/public-media/058f5c0eeb433f373ae6a693.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/1FF6C6E6-E9C3-4D6B-8675-09EEF8C26AD5.png/:/rs=w:1280,h:853": "assets/public-media/843b5bfb08aa6e6e6bad7497.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/2.png/:/rs=w:370,cg:true,m": "assets/public-media/31bf5ec56f29f8d8f8944296.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/2020-2fae2c3.png/:/rs=w:984,h:1476": "assets/public-media/51a5cd7dcc6e62eee64e11b2.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/2025.png/:/rs=w:984,h:1476": "assets/public-media/3dd90514b212673446d8eaf0.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/2026%20Board%20of%20Directors.png/:/cr=t:0%25,l:5.67%25,w:88.67%25,h:100%25/rs=w:600,h:451.12781954887214,cg:true": "assets/public-media/681a8bfde37b8c0a28337ac9.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/208B60D2-71C4-4328-A915-1B76482A00F7.png/:/": "assets/public-media/c4b1447ea0f033c265aeb8c5.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/3.png/:/rs=w:370,cg:true,m": "assets/public-media/a2f8ec71ad5335fcff6d7896.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/3CE94AEB-62AF-4813-8D1C-73B2463381D2.png/:/": "assets/public-media/dbc746681c2d8b78c64323f3.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/3EDB4720-CD9B-4078-B1F3-6D5D3333FBAD.png/:/rs=w:984,h:984": "assets/public-media/1d9bde10aa56a83151806f0f.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/435452148970413250.jpeg/:/rs=w:1000,cg:true,m": "assets/public-media/5a0be2331fdada5b0c6a9ed8.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/435452148970413250.jpeg/:/rs=w:600,cg:true,m": "assets/public-media/44df7a9e27d71359778c66db.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/5C87C13E-60FE-450C-AE60-B52A36B497AB.png/:/rs=w:984,h:1476": "assets/public-media/08431e2582cd4a7e776870b4.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/7B5BBB7D-F8F1-446D-97C7-4D290510C316.png/:/rs=w:984,h:1476": "assets/public-media/9b819630fe52a4009a420528.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/7EF7DDDA-03EB-44DE-8D51-233BE3886C76.png/:/rs=w:984,h:1476": "assets/public-media/fdd745df969cd30a81f2b1d5.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/82DF24DC-C355-4CAC-B0F7-F9CCC2141D29.png/:/rs=w:984,h:1476": "assets/public-media/c78538e2c5312e54072fd7c1.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/83651C2A-C58B-4529-8FF9-123AEC2ED7F4.png/:/rs=w:984,h:1476": "assets/public-media/80833849fb16e858633d9e1b.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/8C048279-C02B-49C2-A290-6F9E871977ED.png/:/cr=t:5.56%25,l:0%25,w:100%25,h:88.89%25/rs=w:600,h:800,cg:true": "assets/public-media/c706b0df48221ba66a816db4.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/9AB1A075-3EA0-4A97-B03D-5C78A0D69FA1.png/:/rs=w:984,h:1476": "assets/public-media/227e8f0e6d2083a7fa2f280c.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/AJ%20Gators%20Logo-5db02eb.PNG/:/": "assets/public-media/695e7a6335e29213ccdca812.png",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Amy%20Melfy.jpg/:/cr=t:12.52%25,l:0%25,w:100%25,h:74.96%25/rs=w:600,h:600,cg:true": "assets/public-media/932dd756a9a934047bbf83a8.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/B6017964-E6E9-41B3-BE01-BA2BA2D26547.png/:/rs=w:984,h:1476": "assets/public-media/2178bc8e0ba449d550727ac6.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Ben%20Dillon.jpg/:/cr=t:0.03%25,l:0%25,w:100%25,h:99.95%25/rs=w:600,h:800,cg:true": "assets/public-media/2367e8e8d471d9abf7fb014a.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Big%20John.png/:/cr=t:5.56%25,l:0%25,w:100%25,h:88.89%25/rs=w:1200,h:1600,cg:true": "assets/public-media/43efad7c9e25d8f0120f6c0f.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Big%20John.png/:/cr=t:5.56%25,l:0%25,w:100%25,h:88.89%25/rs=w:600,h:800,cg:true": "assets/public-media/282656f4900d7d4eeb55e749.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Big%20Lick%202.0%20No%20Background-7996f12.png": "assets/public-media/8d4694992a84c49f04a6daa2.png",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2015%2C%202026%2C%2006_12_08%20PM.png/:/rs=w:984,h:1476": "assets/public-media/89f453656b24793f11871395.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2015%2C%202026%2C%2006_12_34%20PM.png/:/rs=w:984,h:1476": "assets/public-media/63480b201b27d6462e2447e4.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2015%2C%202026%2C%2006_18_13%20PM.png/:/rs=w:984,h:1476": "assets/public-media/6231c9e7dba50564f88c8c5f.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2015%2C%202026%2C%2009_11_48%20AM.png/:/rs=w:984,h:1476": "assets/public-media/6ed6892b3967cda9205722f6.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2015%2C%202026%2C%2009_13_23%20AM.png/:/rs=w:984,h:1476": "assets/public-media/8de0c8bd6607ed875218a89c.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2015%2C%202026%2C%2009_14_43%20AM.png/:/rs=w:984,h:1476": "assets/public-media/c89cdecab38544124025f40f.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2016%2C%202026%2C%2007_41_08%20AM.png": "assets/public-media/3b49baa481248cfb0981639a.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/ChatGPT%20Image%20Jan%2016%2C%202026%2C%2007_41_08%20AM.png/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:1280,h:853": "assets/public-media/9144c790cadaf7689bc08fbf.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Cornerstone%20Masonry-4634276.jpg/:/": "assets/public-media/3f1d857390751b8bc115f7fb.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/D8CD634D-B1C9-408F-82B2-303B0A0BFEBB.png/:/rs=w:984,h:1476": "assets/public-media/d57aa7550b248233f102f2ab.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/DBAC31B6-AA91-4CA5-BDF3-DACD97B4FB1B.png/:/rs=w:1280,h:853": "assets/public-media/4d1df19d2e53f2d4fd9c7913.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/David%20Reed.jpg/:/cr=t:0.03%25,l:0%25,w:100%25,h:99.95%25/rs=w:600,h:800,cg:true": "assets/public-media/9fbba71e97686bd9eb72641a.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Director%20-%20Al.jpg/:/cr=t:0%25,l:13.76%25,w:72.47%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/945122028bd9c156ae6b5808.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Director%20-%20Al.jpg/:/cr=t:0%25,l:13.76%25,w:72.47%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/dd6e7572b84a737632bc2ab0.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/E18094EE-9027-4A5B-87B1-B93268717DE2.png/:/rs=w:984,h:984": "assets/public-media/c300290f290dda7adcab1594.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/E204E84D-0476-444D-921F-5D18F093E164.png/:/rs=w:984,h:1476": "assets/public-media/d82a303272fadf4e7ca78271.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/EA0FB540-E1EC-489F-AD21-2A522316F7CC.png/:/rs=w:984,h:1476": "assets/public-media/46b6267c2daa99bf13a15a57.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Elevation27.png": "assets/public-media/92f2572c2482b0ae45582473.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0182.jpeg/:/cr=t:13.65%25,l:0%25,w:100%25,h:61.61%25/rs=w:1200,h:1600,cg:true": "assets/public-media/fd74189b87ce463ed9075400.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0182.jpeg/:/cr=t:13.65%25,l:0%25,w:100%25,h:61.61%25/rs=w:600,h:800,cg:true": "assets/public-media/31ccb3096b7d931d13cddbc4.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0191.png/:/cr=t:19.19%25,l:0%25,w:100%25,h:61.61%25/rs=w:1200,h:1600,cg:true": "assets/public-media/3dd487de52692f73c654dcf1.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0191.png/:/cr=t:19.19%25,l:0%25,w:100%25,h:61.61%25/rs=w:600,h:800,cg:true": "assets/public-media/415daa4fb4d16641e41cae88.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0194.png/:/cr=t:14.98%25,l:0%25,w:100%25,h:61.61%25/rs=w:1200,h:1600,cg:true": "assets/public-media/4fcfee31a7ece4db7275575f.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0194.png/:/cr=t:14.98%25,l:0%25,w:100%25,h:61.61%25/rs=w:600,h:800,cg:true": "assets/public-media/31fca8b38f2f1473665aea29.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0195.jpeg/:/cr=t:0%25,l:12.5%25,w:75%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/d5cd8e9b16ed1ce051e4bc7c.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0195.jpeg/:/cr=t:0%25,l:12.5%25,w:75%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/40cbab229de0176b107c8eb5.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0197.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/8fd99abe0f6d748346d40693.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0197.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/dd48fdc67344bfb9cff06f6d.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0200.png/:/cr=t:0%25,l:0%25,w:100%25,h:61.61%25/rs=w:1200,h:1600,cg:true": "assets/public-media/bcced7c8b0ea261639cb3e1d.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0200.png/:/cr=t:0%25,l:0%25,w:100%25,h:61.61%25/rs=w:600,h:800,cg:true": "assets/public-media/3b19b45d39ce3bba26b75a16.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0201.jpeg/:/cr=t:1.03%25,l:0%25,w:100%25,h:61.61%25/rs=w:1200,h:1600,cg:true": "assets/public-media/a164fd7eec82255af02a2f19.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0201.jpeg/:/cr=t:1.03%25,l:0%25,w:100%25,h:61.61%25/rs=w:600,h:800,cg:true": "assets/public-media/b81b748f3decc3a14b2b9253.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0305.jpeg/:/cr=t:0%25,l:34.3%25,w:50.83%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/f2d89335e10eaeb44dda578f.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0305.jpeg/:/cr=t:0%25,l:34.3%25,w:50.83%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/24d9b5d39a7e189bef3a482d.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0358.jpeg/:/cr=t:8.15%25,l:0%25,w:100%25,h:83.7%25/rs=w:1200,h:1200,cg:true": "assets/public-media/ca6cd93d63d49a36ddfc9376.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0358.jpeg/:/cr=t:8.15%25,l:0%25,w:100%25,h:83.7%25/rs=w:600,h:600,cg:true": "assets/public-media/e567f0b4f89c0e587d028388.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0362-bc7a74f.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/5fbd1dc8e94d51ce40fffe12.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0362-bc7a74f.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/7f0b9c97fea769e50cdfeeca.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0670.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/979260025c7415ab276e70e3.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_0670.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/9271b1f12bf66be5d5ec235e.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_1463.png/:/cr=t:19.35%25,l:0%25,w:100%25,h:61.3%25/rs=w:600,h:800,cg:true": "assets/public-media/1e72b11951aa2c6310e45f44.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_1828.JPG": "assets/public-media/818e6b55cf6e46a57a50496e.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_2491.jpeg/:/cr=t:0%25,l:1.42%25,w:97.15%25,h:100%25/rs=w:1200,h:1600,cg:true": "assets/public-media/c7b87ce81f40d72899aa183b.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_2491.jpeg/:/cr=t:0%25,l:1.42%25,w:97.15%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/2786be2e0787eeab44442813.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/IMG_2519.jpeg/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:600,h:800,cg:true": "assets/public-media/ffddb2e5bd3d9f0ad31004ca.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/James%20Henning.jpg/:/cr=t:0.03%25,l:0%25,w:100%25,h:99.95%25/rs=w:600,h:800,cg:true": "assets/public-media/8f0136a0489fdd973c52392d.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Rob.png/:/cr=t:5.56%25,l:0%25,w:100%25,h:88.89%25/rs=w:1200,h:1600,cg:true": "assets/public-media/b3390d60b763ffc9f395647a.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Rob.png/:/cr=t:5.56%25,l:0%25,w:100%25,h:88.89%25/rs=w:600,h:800,cg:true": "assets/public-media/1373c876dbacfc875106d9a1.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/Tracy%20Hatfield.jpg/:/cr=t:0.03%25,l:0%25,w:100%25,h:99.95%25/rs=w:600,h:800,cg:true": "assets/public-media/fae3cf36e98b600e33737bae.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/blob-98e0c29.png/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:1200,cg:true": "assets/public-media/bad024fddc283b1108f7ec47.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/blob-98e0c29.png/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:600,cg:true": "assets/public-media/19bd2d81495a4004a86b4f36.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/blob-e013725.png/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:1200,cg:true": "assets/public-media/807ce715eb69cc2a557e9f7a.jpg",
  "https://img1.wsimg.com/isteam/ip/a61a7501-5b4e-4a14-8b09-6b6b40dc23cf/blob-e013725.png/:/cr=t:0%25,l:0%25,w:100%25,h:100%25/rs=w:600,cg:true": "assets/public-media/4936bc49cee2d8f92d43b9f2.jpg",
  "https://raw.githubusercontent.com/bsscvb-maker/bsscportal/f86dc54ef57bad54df22df785574bc1241aead3b/assets/boneshakers-rumble-through-restored.jpg": "assets/boneshakers-rumble-through-restored.jpg",
  "https://bsscvb-maker.github.io/bsscportal/assets/bft-pocket-artwork.webp?v=20261220": "assets/bft-pocket-artwork.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/bft-pocket-artwork.webp": "assets/bft-pocket-artwork.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/autobell.webp": "assets/sponsor-logos/autobell.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/bobs-gun-shop.webp": "assets/sponsor-logos/bobs-gun-shop.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/chicks-oyster-bar.webp": "assets/sponsor-logos/chicks-oyster-bar.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/chubbs.png": "assets/sponsor-logos/chubbs.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/elevation27.png": "assets/sponsor-logos/elevation27.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/fit4life.webp": "assets/sponsor-logos/fit4life.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/grindstone-athletics.png": "assets/sponsor-logos/grindstone-athletics.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/herrs.png": "assets/sponsor-logos/herrs.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/ironclad-harley.png": "assets/sponsor-logos/ironclad-harley.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/local-beach.png": "assets/sponsor-logos/local-beach.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/murphys-irish-pub.png": "assets/sponsor-logos/murphys-irish-pub.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/outdoor-dog-supply.png": "assets/sponsor-logos/outdoor-dog-supply.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/pinboys.png": "assets/sponsor-logos/pinboys.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/quemar-cocina.png": "assets/sponsor-logos/quemar-cocina.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/scotty-quixx-east.png": "assets/sponsor-logos/scotty-quixx-east.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/scotty-quixx-west.png": "assets/sponsor-logos/scotty-quixx-west.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/southern-bank.svg": "assets/sponsor-logos/southern-bank.svg",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/starbucks.svg": "assets/sponsor-logos/starbucks.svg",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/surf-rider.png": "assets/sponsor-logos/surf-rider.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/atlantic-on-pacific.png": "assets/sponsor-logos/atlantic-on-pacific.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/wilmik-concrete.png": "assets/sponsor-logos/wilmik-concrete.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/yard-house.png": "assets/sponsor-logos/yard-house.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/wavy-10.png": "assets/sponsor-logos/wavy-10.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/wtkr-news-3.png": "assets/sponsor-logos/wtkr-news-3.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/ground-effects.png": "assets/sponsor-logos/ground-effects.png",
  "https://ewscripps.brightspotcdn.com/dims4/default/2b76f2a/2147483647/strip/true/crop/5100x1758+0+0/resize/400x138!/quality/90/?url=http%3A%2F%2Fewscripps-brightspot.s3.amazonaws.com%2F2e%2F4e%2F9e2805e04ebe8c2a7df576f40dc3%2Fwtkr-logo.png": "assets/public-media/b2e6c4971eee110851243507.png",
  "https://static.spotapps.co/website_images/ab_websites/94073_website_v1/new_logo_1.png": "assets/public-media/fb3b9adeda9b73be345d2690.png",
  "https://www.wavy.com/wp-content/uploads/sites/3/2019/09/LOGO-colors-3-with-texture-HORIZONTAL-2-1.png": "assets/public-media/7739e864007d42ca4b5912e0.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/commitment-issues.jpg": "assets/sponsor-logos/commitment-issues.jpg",
  "https://www.commitmentissuesband.com/logo1200-transparent.png": "assets/sponsor-logos/commitment-issues.jpg",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/fusion-cycles.png": "assets/sponsor-logos/fusion-cycles.png",
  "https://www.fusioncyclesinc.com/portals/fusioncyclesinc/Fusion%20Cycles%20new%20logo1.png?ver=rrmPfP1BisOqPDaliMRHuA%3d%3d": "assets/sponsor-logos/fusion-cycles.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/sunrise-cycles.png": "assets/sponsor-logos/sunrise-cycles.png",
  "https://www.sunrisecycle.com/portals/sunrisecycle/Skins/sunrisecycle-EightyFour//images/logo.png": "assets/sponsor-logos/sunrise-cycles.png",
  "https://bsscvb-maker.github.io/bsscportal/assets/pachvrs-logo.webp": "assets/pachvrs-logo.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/beach-towing-transparent.webp": "assets/beach-towing-transparent.webp",
  "https://bsscvb-maker.github.io/bsscportal/assets/sponsor-logos/ymca.webp": "assets/sponsor-logos/ymca.webp",
  "https://cdn.jsdelivr.net/gh/aaronfagan/svg-credit-card-payment-icons@main/flat-rounded/paypal.svg": "assets/payment-icons/paypal.svg",
  "https://cdn.jsdelivr.net/gh/aaronfagan/svg-credit-card-payment-icons@main/flat-rounded/visa.svg": "assets/payment-icons/visa.svg",
  "https://cdn.jsdelivr.net/gh/aaronfagan/svg-credit-card-payment-icons@main/flat-rounded/mastercard.svg": "assets/payment-icons/mastercard.svg",
  "https://cdn.jsdelivr.net/gh/aaronfagan/svg-credit-card-payment-icons@main/flat-rounded/discover.svg": "assets/payment-icons/discover.svg",
  "https://cdn.jsdelivr.net/gh/aaronfagan/svg-credit-card-payment-icons@main/flat-rounded/amex.svg": "assets/payment-icons/amex.svg"
};
  const publicRoutes = {"https://boneshakerssocialclub.com/event-calendar":"events.html"};
  const own = path => new URL(path, document.baseURI).href;
  function rewriteCSS(value) {
    return value.replace(/url\(\s*(['"]?)(https:\/\/[^)'"]+)\1\s*\)/g, (all, quote, url) => {
      const local = media[url.trim()];
      return local ? 'url("' + own(local) + '")' : all;
    });
  }
  function update(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches("img,source,video")) {
      for (const attr of ["src","data-src","poster"]) {
        const original = node.getAttribute(attr);
        if (original && media[original]) node.setAttribute(attr, own(media[original]));
      }
    }
    if (node.matches("a[href]")) {
      const original = node.getAttribute("href");
      if (publicRoutes[original]) node.setAttribute("href", own(publicRoutes[original]));
    }
    if (node.hasAttribute("style")) {
      const old = node.getAttribute("style"), next = rewriteCSS(old);
      if (next !== old) node.setAttribute("style", next);
    }
    if (node.tagName === "STYLE") {
      const old = node.textContent, next = rewriteCSS(old);
      if (next !== old) node.textContent = next;
    }
  }
  const selector = "img,source,video,a[href],[style],style";
  function scan(root) {
    update(root);
    if (root.querySelectorAll) root.querySelectorAll(selector).forEach(update);
  }
  const observer = new MutationObserver(records => {
    for (const m of records) {
      if (m.type === "attributes") update(m.target);
      else if (m.type === "characterData") update(m.target.parentElement);
      else {
        if (m.target.tagName === "STYLE") update(m.target);
        for (const node of m.addedNodes) if (node.nodeType === 1) scan(node);
      }
    }
  });
  observer.observe(document.documentElement, {subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["src","data-src","poster","style","href"]});
  scan(document);
})();
