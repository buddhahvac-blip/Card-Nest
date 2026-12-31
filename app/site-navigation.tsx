'use client';

import {useEffect,useId,useRef,useState,type MouseEvent} from 'react';
import {ChevronDown,Compass,Gift,Menu,UserRound,X} from 'lucide-react';
import Image from 'next/image';
import {navigationDungeon,navigationGroups,navigationHome,navigationPacks,navigationAccount,navigationMobileQuickLinks,type NavigationItem} from '@/lib/site-navigation';
import styles from './site-navigation.module.css';

type Props={page?:string;go?:(page:string)=>void;goPacks?:()=>void};

export default function SiteNavigation({page,go,goPacks}:Props){
  const [openGroup,setOpenGroup]=useState<string|null>(null);
  const [mobileOpen,setMobileOpen]=useState(false);
  const wrapper=useRef<HTMLElement>(null);
  const mobileButton=useRef<HTMLButtonElement>(null);
  const groupButtons=useRef(new Map<string,HTMLButtonElement>());
  const id=useId();

  useEffect(()=>{
    function outside(event:PointerEvent){
      if(event.target instanceof Node&&!wrapper.current?.contains(event.target)){
        setOpenGroup(null);setMobileOpen(false);
      }
    }
    function escape(event:KeyboardEvent){
      if(event.key!=='Escape'||(!openGroup&&!mobileOpen))return;
      if(openGroup){
        groupButtons.current.get(openGroup)?.focus();setOpenGroup(null);
      }else{
        mobileButton.current?.focus();setMobileOpen(false);
      }
    }
    function resize(){setOpenGroup(null);setMobileOpen(false);}
    const breakpoint=window.matchMedia('(max-width: 960px)');
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    breakpoint.addEventListener('change',resize);
    return()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('keydown',escape);
      breakpoint.removeEventListener('change',resize);
    };
  },[openGroup,mobileOpen]);

  function activate(event:MouseEvent<HTMLAnchorElement>,item:NavigationItem){
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    setOpenGroup(null);setMobileOpen(false);
    if(item.section&&go){event.preventDefault();go(item.section);}
    else if(item.href===navigationPacks.href&&goPacks){event.preventDefault();goPacks();}
  }
  function current(item:NavigationItem){return !!item.section&&page===item.section;}

  return <header className={styles.header} ref={wrapper} onBlur={event=>{
    if(event.relatedTarget instanceof Node&&!event.currentTarget.contains(event.relatedTarget)){
      setOpenGroup(null);setMobileOpen(false);
    }
  }}>
    <a className={styles.brand} href={navigationHome.href} onClick={event=>activate(event,navigationHome)} aria-label={navigationHome.label}>
      <Image src="/brand/nestrune-crest.webp" width={48} height={48} alt="" className={styles.crest} priority/>
      <span>Nest<span className={styles.gold}>Rune</span><small>A WORLD WORTH COLLECTING</small></span>
    </a>
    <a href={navigationDungeon.href} className={styles.dungeon} onClick={event=>activate(event,navigationDungeon)}><Compass size={17} aria-hidden="true"/><span>{navigationDungeon.label}</span></a>
    <button ref={mobileButton} className={styles.mobileToggle} type="button" aria-label={mobileOpen?'Close navigation':'Open navigation'} aria-controls={id+'-nav'} aria-expanded={mobileOpen} onClick={()=>{setMobileOpen(!mobileOpen);setOpenGroup(null);}}>
      {mobileOpen?<X size={22}/>:<Menu size={22}/>}
    </button>
    <nav id={id+'-nav'} className={`${styles.nav} ${mobileOpen?styles.mobileOpen:''}`} aria-label="Main navigation">
      <div className={styles.quickLinks} aria-label="Quick collector links">
        {navigationMobileQuickLinks.map(item=><a key={item.href} href={item.href} onClick={event=>activate(event,item)}>{item.label}</a>)}
      </div>
      {navigationGroups.map((group,index)=>{
        const expanded=openGroup===group.label;
        const active=group.items.some(current);
        const panelId=id+'-group-'+index;
        return <div key={group.label} className={styles.group}>
          <button ref={element=>{if(element)groupButtons.current.set(group.label,element);else groupButtons.current.delete(group.label);}} type="button" className={`${styles.groupButton} ${active?styles.active:''}`} aria-expanded={expanded} aria-controls={panelId} onClick={()=>setOpenGroup(expanded?null:group.label)}>
            {group.label}<ChevronDown size={15} className={expanded?styles.rotated:undefined} aria-hidden="true"/>
          </button>
          <div className={styles.panel} id={panelId} hidden={!expanded}>
            {group.items.map(item=><a key={item.href} href={item.href} onClick={event=>activate(event,item)} aria-current={current(item)?'page':undefined}>
              <span>{item.label}</span>{item.note&&<small>{item.note}</small>}
            </a>)}
          </div>
        </div>;
      })}
    </nav>
    <div className={styles.actions}>
      <a href={navigationPacks.href} className={styles.freePacks} onClick={event=>activate(event,navigationPacks)}><Gift size={17} aria-hidden="true"/><span>Free Packs</span></a>
      <a href={navigationAccount.href} className={styles.account} aria-label="My Nest" onClick={event=>activate(event,navigationAccount)} aria-current={current(navigationAccount)?'page':undefined}><UserRound size={19} aria-hidden="true"/><span>My Nest</span></a>
    </div>
  </header>;
}
