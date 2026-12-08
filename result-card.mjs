import { GiftPortrait } from './portrait.mjs';
import { isEnglish } from './i18n.mjs';

function fitLines(ctx,text,width,joiner) {
  const segments=joiner ? text.split(' ') : typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(text),item=>item.segment) : Array.from(text);
  const units=joiner ? segments : segments.reduce((words,segment)=>{
      if (words.length && /^[，。！？、；：）”’]/.test(segment)) words[words.length-1] += segment;
      else words.push(segment);
      return words;
    },[]);
  const split=limit=>{
    const result=[];
    let line='';
    for(const unit of units){
      const next=line ? line+joiner+unit : unit;
      if(line && ctx.measureText(next).width>limit){result.push(line.trim());line=unit.trimStart();}
      else line=next;
    }
    if(line.trim()) result.push(line.trim());
    return result;
  };
  const full=split(width);
  if(full.length<2) return full;
  const balanced=split(Math.min(width,ctx.measureText(text).width/full.length + width*.09));
  return balanced.length===full.length ? balanced : full;
}

export class ResultCard {
  #result;
  #theme;
  #portrait;
  #mount;
  #word;
  #window;
  #preview;
  #download;
  #previewImage;
  #previewURL;

  constructor(card,catalog) {
    this.card=card;this.catalog=catalog;
    this.#mount=card.querySelector('#card-model');
    this.#word=card.querySelector('#gift-name');
    this.#window=new ResizeObserver(()=>this.render());
    this.#window.observe(this.#mount);
    this.#preview=document.querySelector('#png-preview');
    this.#download=this.#preview.querySelector('#download-png');
    this.#previewImage=this.#preview.querySelector('img');
    this.#preview.querySelector('#close-png').addEventListener('click',()=>this.#preview.close());
    this.#preview.addEventListener('close',()=>{
      if (this.#previewURL) URL.revokeObjectURL(this.#previewURL);
      this.#previewURL=undefined;
      this.#previewImage.removeAttribute('src');
      this.#download.removeAttribute('href');
    });
    card.querySelector('#save-card').addEventListener('click',()=>this.save());
  }

  present(result) {
    this.#result=result;
    this.#theme=this.catalog.themes[result.edition];
    const theme=this.#theme, wish=result.wish, gift=result.gift;
    this.card.style.setProperty('--card-paper',theme.paper);
    this.card.style.setProperty('--card-ink',theme.ink);
    this.card.style.setProperty('--card-accent',theme.accent);
    this.card.dataset.edition=result.edition;
    this.card.querySelector('#card-series').textContent=`${theme.zh} · ${theme.en}`;
    this.card.querySelector('#card-number').textContent=`${wish.id} / No. ${String(result.number).padStart(3,'0')}`;
    this.card.querySelector('#secret-name').textContent=theme.title ?? '';
    this.card.querySelector('#secret-name').hidden=!theme.title;
    this.card.querySelector('#card-label').textContent=`${gift.zh} · ${gift.en}`;
    this.#word.textContent=wish.zh;
    this.card.querySelector('#card-translation').textContent=wish.en;
    this.card.hidden=false;
    this.card.scrollTop=0;
    this.render();
  }

  render() {
    if(this.card.hidden || !this.#result || !this.#mount.clientWidth || !this.#mount.clientHeight) return;
    const giftName = isEnglish() ? this.#result.gift.en : this.#result.gift.zh;
    try {
      this.#portrait ??= new GiftPortrait();
      const dpr=Math.min(devicePixelRatio,1.5);
      const image=this.#portrait.show(this.#result.gift.id,this.#theme.paper,
        Math.round(this.#mount.clientWidth*dpr),Math.round(this.#mount.clientHeight*dpr));
      if(image.parentElement!==this.#mount) this.#mount.append(image);
      this.#mount.setAttribute('aria-label',giftName);
    } catch (error) {
      this.#mount.textContent=giftName;
      console.error(error);
    }
  }

  async save() {
    if(!this.#result || !this.#portrait) return;
    const result=this.#result, theme=this.#theme;
    await document.fonts?.ready;
    const canvas=document.createElement('canvas'); canvas.width=900;canvas.height=1120;
    const ctx=canvas.getContext('2d'), center=450;
    ctx.fillStyle=theme.paper;ctx.fillRect(0,0,900,1120);
    ctx.lineWidth=2;ctx.strokeStyle=theme.accent;ctx.strokeRect(37,37,826,1046);
    ctx.textAlign='center';ctx.fillStyle=theme.ink;
    ctx.font='50px Lilita, sans-serif';ctx.fillText('GOOD THINGS CLUB.',center,118);
    ctx.font='24px system-ui';ctx.fillText(`${theme.zh} · ${theme.en}    /    ${result.wish.id} / No. ${String(result.number).padStart(3,'0')}`,center,164);
    if(theme.title){ctx.font='italic 25px Georgia';ctx.fillText(theme.title,center,201);}
    try{
      const portrait=this.#portrait.show(result.gift.id,theme.paper,780,460);
      ctx.drawImage(portrait,60,208,780,460);
    } finally { this.render(); }
    ctx.font='20px system-ui';ctx.fillText(result.gift.en,center,686);
    let y=760;
    ctx.font='bold 44px system-ui';
    for(const line of fitLines(ctx,result.wish.zh,740,'')){ctx.fillText(line,center,y);y+=62;}
    ctx.font='26px Georgia';
    for(const line of fitLines(ctx,result.wish.en,680,' ')){ctx.fillText(line,center,y+4);y+=35;}
    ctx.font='italic 26px Georgia';ctx.fillText('See you at the end of 2027.',center,1004);
    ctx.font='18px system-ui';ctx.fillText('随机新年祝福 · 仅供娱乐',center,1042);
    canvas.toBlob(blob=>{
      if(!blob)return;
      const url=URL.createObjectURL(blob);
      const name=`GOOD-THINGS-2027-${result.wish.id}.png`;
      if (matchMedia('(pointer: coarse)').matches && typeof this.#preview.showModal === 'function') {
        if (this.#previewURL) URL.revokeObjectURL(this.#previewURL);
        this.#previewURL=url;
        this.#previewImage.src=url;
        this.#download.href=url;
        this.#download.download=name;
        if (!this.#preview.open) this.#preview.showModal();
      } else {
        const anchor=document.createElement('a');
        anchor.href=url;
        anchor.download=name;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
      }
    },'image/png');
  }
}
