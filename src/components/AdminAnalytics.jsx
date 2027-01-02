import DateRangeFilter from '../components/DateRangeFilter';
import {useRefreshEffect} from '../hooks/useWorkspaceRefresh';
import React,{useEffect,useMemo,useState} from 'react';
import {UsersRound,CalendarCheck2,BriefcaseBusiness,TrendingUp,UserCog,Target,CalendarRange,UserX,Building2,Code2,Activity,AlertTriangle,ArrowUpRight,Clock3,BadgeCheck,XCircle,Percent} from 'lucide-react';
import {api} from '../api';
import {getDateRange,rangeOptions} from '../dateRanges';
import InterviewCalendar from './InterviewCalendar';
import TomorrowSchedule from './TomorrowSchedule';
import TodaySchedule from './TodaySchedule';
import PendingSupportRequests from './PendingSupportRequests';
import {useAuth} from '../App';
import {dashboardGreeting} from '../greeting';
import {SkeletonKpis} from './Skeleton';

const colors=['#F97316','#3B37A3','#FF9F43','#4F46E5','#16A34A','#D97706','#6366F1','#DC2626'];

export default function AdminAnalytics(){
  const {user}=useAuth(),[now,setNow]=useState(()=>new Date()),greeting=dashboardGreeting(user,now);
  const [period,setPeriod]=useState('all'),[data,setData]=useState(null),[tomorrow,setTomorrow]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),1000);return()=>clearInterval(timer)},[]);
  useRefreshEffect(()=>{const params=new URLSearchParams(Object.entries(getDateRange(period)).filter(([,v])=>v)),tomorrowParams=new URLSearchParams(getDateRange('tomorrow'));setLoading(true);Promise.all([api('/admin/analytics?'+params),api('/interviews?limit=100&'+tomorrowParams)]).then(([database,tomorrowDatabase])=>{setData(database);setTomorrow([...tomorrowDatabase.items].sort((a,b)=>String(a.interviewTime).localeCompare(String(b.interviewTime))))}).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[period]);
  if(error)return <div className="alert">{error}</div>;
  const k=data?.kpis||{},periodLabel=rangeOptions.find(([key])=>key===period)?.[1]||'Selected period';
  const cards=[
    ['Total interviews',k.total,BriefcaseBusiness,'violet'],
    ["Today's interviews",k.today,CalendarCheck2,'cyan'],
    ['Upcoming',k.upcoming,CalendarRange,'blue'],
    ['Unassigned',k.unassigned,UserX,'pink'],
    ['Candidates',k.registered,UsersRound,'blue'],
    ['Active staff',k.activeStaff,UserCog,'amber'],
    ['In progress',k.inProgress??0,Activity,'violet'],
    ['Rejected',k.rejected??0,XCircle,'pink'],
    ['Selected / placed',k.selected,Target,'green'],
    ['Verified placed',k.placedCandidates??0,BadgeCheck,'green'],
    ['Selection rate',`${k.conversion||0}%`,TrendingUp,'amber'],
    ['Placement rate',`${k.placementRate||0}%`,Percent,'cyan']
  ];
  return <div className={loading?'bi-dashboard bi-loading':'bi-dashboard'}>
    <section className="bi-title"><div><div className="bi-meta"><span className="eyebrow">{greeting.date} · ADMIN INTELLIGENCE</span><span className="bi-live-clock" title="Live clock"><Clock3 size={13}/>{now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true})}</span></div><h1>{greeting.title}</h1><p>{greeting.message}</p></div><div className="bi-title-actions"><DateRangeFilter value={period} onChange={setPeriod}/> </div></section>
    <PendingSupportRequests/>
    {loading&&!data?<SkeletonKpis count={12}/>:<section className="bi-kpis executive-kpis">{cards.map(([label,value,Icon,tone])=><article className={`bi-kpi ${tone}`} key={label}><div><span>{label}</span><strong>{value??'—'}</strong></div><i><Icon/></i></article>)}</section>}
    <section className="executive-calendar"><ExecutiveSummary data={data}/><InterviewCalendar role="admin" todayScheduleId="today-schedule"/></section>
    <TomorrowSchedule items={tomorrow} showSupport/>
    <section className="bi-grid">
      <ChartCard title="Interview trend" subtitle="Interviews by day" wide><TrendChart data={data?.trend||[]}/></ChartCard>
      <ChartCard title="Status distribution" subtitle="Current pipeline health"><DonutChart data={data?.status||[]}/></ChartCard>
      <ChartCard title="Technology-wise interviews" subtitle="Count and percentage of total interviews"><TechnologyMix data={data?.technology||[]} total={k.total||0}/></ChartCard>
      <ChartCard title="Top companies" subtitle="Companies by interview volume"><CompanyBars data={data?.company||[]} total={k.total||0}/></ChartCard>
      <ChartCard title={`Staff support · ${periodLabel}`} subtitle="Assigned interviews per staff member"><StaffBars data={data?.staffWorkload||[]} periodLabel={periodLabel}/></ChartCard>
      <ChartCard id="today-schedule" title={`Today's schedule (${data?.today?.length||0})`} subtitle="Earliest interview first · IST" wide><TodaySchedule items={data?.today||[]}/></ChartCard>
    </section>
  </div>
}

function mergeGroups(primary,items,key,limit=10){const counts=new Map(primary.map(item=>[item._id,item.count]));items.forEach(item=>{const value=item[key]||'Unknown';counts.set(value,(counts.get(value)||0)+1)});return [...counts].map(([_id,count])=>({_id,count})).sort((a,b)=>b.count-a.count).slice(0,limit)}
const localDayKey=value=>{const d=new Date(value);if(Number.isNaN(d.getTime()))return '';return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
function mergeSheetAnalytics(database,items){const todayStart=new Date();todayStart.setHours(0,0,0,0);const todayEnd=new Date(todayStart);todayEnd.setHours(23,59,59,999);const weekStart=new Date(todayStart);weekStart.setDate(weekStart.getDate()-6);const monthStart=new Date(todayStart);monthStart.setDate(monthStart.getDate()-29);const today=items.filter(item=>{const date=new Date(item.interviewDate);return date>=todayStart&&date<=todayEnd}),sheetSelected=items.filter(item=>['Selected','Placed'].includes(item.status)).length,total=(database.kpis.total||0)+items.length;const trendCounts=new Map((database.trend||[]).map(item=>[item._id,item.count]));items.forEach(item=>{if(item.interviewDate){const day=localDayKey(item.interviewDate);if(day)trendCounts.set(day,(trendCounts.get(day)||0)+1)}});const technology=mergeGroups(database.technology||[],items,'technology'),company=mergeGroups(database.company||[],items,'companyName'),status=mergeGroups(database.status||[],items,'status');const staffWorkload=(database.staffWorkload||[]).map(member=>{const sheetAssigned=items.filter(item=>item.assignedStaff?.some(person=>String(person._id)===String(member._id)));const sheetCandidates=sheetAssigned.map(item=>item.candidateName);const sToday=sheetAssigned.filter(item=>{const d=new Date(item.interviewDate);return d>=todayStart&&d<=todayEnd}).length;const sWeek=sheetAssigned.filter(item=>{const d=new Date(item.interviewDate);return d>=weekStart&&d<=todayEnd}).length;const sMonth=sheetAssigned.filter(item=>{const d=new Date(item.interviewDate);return d>=monthStart&&d<=todayEnd}).length;return {...member,count:(member.count||0)+sheetCandidates.length,todayCount:(member.todayCount||0)+sToday,weekCount:(member.weekCount||0)+sWeek,monthCount:(member.monthCount||0)+sMonth,candidates:[...(member.candidates||[]),...sheetCandidates]}}).sort((a,b)=>b.count-a.count);const sheetUnassigned=items.filter(item=>!item.assignedStaff?.length).length;return {...database,technology,company,status,staffWorkload,trend:[...trendCounts].map(([_id,count])=>({_id,count})).sort((a,b)=>a._id.localeCompare(b._id)),today:[...(database.today||[]),...today].sort((a,b)=>String(a.interviewTime).localeCompare(String(b.interviewTime))),kpis:{...database.kpis,total,today:(database.kpis.today||0)+today.length,upcoming:(database.kpis.upcoming||0)+items.filter(item=>new Date(item.interviewDate)>todayEnd).length,unassigned:(database.kpis.unassigned||0)+sheetUnassigned,selected:(database.kpis.selected||0)+sheetSelected,placed:(database.kpis.placed||0)+items.filter(item=>item.status==='Placed').length,inProgress:(database.kpis.inProgress||0)+items.filter(item=>item.status==='In Progress').length,rejected:(database.kpis.rejected||0)+items.filter(item=>item.status==='Rejected').length,conversion:total?Math.round(((database.kpis.selected||0)+sheetSelected)/total*100):0},insights:{...database.insights,busiestTechnology:technology[0]?{name:technology[0]._id,count:technology[0].count}:null,busiestCompany:company[0]?{name:company[0]._id,count:company[0].count}:null,averagePerCandidate:database.kpis.registered?Number((total/database.kpis.registered).toFixed(1)):0}}}

function ExecutiveSummary({data}){const k=data?.kpis||{},insights=data?.insights||{};const alerts=[k.unassigned?`${k.unassigned} interviews need staff assignment`:'All interviews have staff coverage',k.today?`${k.today} interviews scheduled today`:'No interviews scheduled today',k.upcoming?`${k.upcoming} upcoming interviews in the pipeline`:'No future interviews scheduled'];return <section className="executive-row"><article className="insight-card"><header><Activity/><div><strong>Executive summary</strong><small>Automatically generated from live records</small></div></header><div className="insight-metrics"><div><Code2/><span>Top domain</span><strong>{insights.busiestTechnology?.name||'No data'}</strong><small>{insights.busiestTechnology?.count||0} interviews</small></div><div><Building2/><span>Top company</span><strong>{insights.busiestCompany?.name||'No data'}</strong><small>{insights.busiestCompany?.count||0} interviews</small></div><div><UsersRound/><span>Avg. per candidate</span><strong>{insights.averagePerCandidate||0}</strong><small>interviews each</small></div></div></article><article className="attention-card"><header><AlertTriangle/><div><strong>Management attention</strong><small>Items requiring awareness</small></div></header>{alerts.map((text,index)=><div className={index===0&&k.unassigned?'warning':'okay'} key={text}><i/><span>{text}</span><ArrowUpRight/></div>)}</article></section>}

function ChartCard({id,title,subtitle,wide,children}){return <article id={id} tabIndex={id?-1:undefined} className={wide?'bi-card wide':'bi-card'}><header><div><h3>{title}</h3><p>{subtitle}</p></div><span className="live-dot">Live</span></header><div className="bi-chart">{children}</div></article>}
function HorizontalBars({data}){const max=Math.max(...data.map(x=>x.count),1);return <div className="hbars">{data.length?data.map((item,index)=><div key={item._id||'Unknown'}><div><span>{item._id||'Unknown'}</span><strong>{item.count}</strong></div><i><b style={{width:`${item.count/max*100}%`,background:colors[index%colors.length]}}/></i></div>):<Empty/>}</div>}
function TechnologyMix({data,total}){let cursor=0;const segments=data.map((item,index)=>{const percentage=total?item.count/total*100:0,start=cursor;cursor+=percentage;return {...item,percentage,start,end:cursor,color:colors[index%colors.length]}});return data.length?<div className="techmix"><div className="techsummary"><div className="techdonut" style={{background:`conic-gradient(${segments.map(item=>`${item.color} ${item.start}% ${item.end}%`).join(',')})`}}><div><strong>{total}</strong><span>Total interviews</span><small>{data.length} technologies</small></div></div></div><div className="techlist">{segments.map(item=><div key={item._id||'Unknown'}><i style={{background:item.color}}/><div><strong>{item._id||'Unknown'}</strong><span><b style={{width:`${item.percentage}%`,background:item.color}}/></span></div><em>{item.count}<small>{Math.round(item.percentage)}%</small></em></div>)}</div></div>:<Empty/>}
function CompanyBars({data,total}){
  const max=Math.max(...data.map(x=>x.count),1);
  const top6=data.slice(0,6);
  const topSum=top6.reduce((sum,x)=>sum+x.count,0);
  const grandTotal=total||data.reduce((sum,x)=>sum+x.count,0)||1;
  const sharePct=Math.round(topSum/grandTotal*100);
  const avg=top6.length?Math.round(topSum/top6.length):0;
  const leader=data[0];
  if(!data.length)return <Empty/>;
  return <div style={{display:'flex',flexDirection:'column',gap:16}}>
    <div className="companybars">{top6.map((item,index)=><div key={item._id||'Unknown'}><span title={item._id}>{item._id||'Unknown'}</span><i><b style={{height:`${Math.max(10,item.count/max*100)}%`,background:colors[index%colors.length]}}/></i><strong>{item.count}</strong></div>)}</div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:8}}>
      <div style={{padding:'10px 12px',borderRadius:12,background:'var(--soft,rgba(148,163,184,0.08))',border:'1px solid var(--line,rgba(148,163,184,0.18))'}}>
        <small style={{display:'block',fontSize:10.5,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>Leading</small>
        <strong style={{display:'block',fontSize:13.5,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={leader?._id}>{leader?._id||'—'}</strong>
      </div>
      <div style={{padding:'10px 12px',borderRadius:12,background:'var(--soft,rgba(148,163,184,0.08))',border:'1px solid var(--line,rgba(148,163,184,0.18))'}}>
        <small style={{display:'block',fontSize:10.5,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>Top 6 share</small>
        <strong style={{display:'block',fontSize:15,marginTop:2}}>{sharePct}%</strong>
      </div>
      <div style={{padding:'10px 12px',borderRadius:12,background:'var(--soft,rgba(148,163,184,0.08))',border:'1px solid var(--line,rgba(148,163,184,0.18))'}}>
        <small style={{display:'block',fontSize:10.5,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>Avg / company</small>
        <strong style={{display:'block',fontSize:15,marginTop:2}}>{avg}</strong>
      </div>
    </div>
    <div style={{display:'grid',gap:8}}>
      {data.slice(0,5).map((item,index)=>{
        const pct=Math.max(1,Math.round(item.count/grandTotal*100));
        const color=colors[index%colors.length];
        return <div key={item._id||'Unknown'} style={{display:'grid',gridTemplateColumns:'24px minmax(0,1fr) auto',alignItems:'center',gap:10,padding:'6px 10px',borderRadius:10,background:'var(--soft,rgba(148,163,184,0.05))',border:'1px solid var(--line,rgba(148,163,184,0.14))'}}>
          <span style={{fontSize:11,fontWeight:700,color:'var(--muted)',fontVariantNumeric:'tabular-nums'}}>#{index+1}</span>
          <div style={{minWidth:0}}>
            <div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:12.5,marginBottom:4}}>
              <strong style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{item._id||'Unknown'}</strong>
            </div>
            <i style={{display:'block',height:5,borderRadius:999,background:'var(--line,rgba(148,163,184,0.18))',overflow:'hidden'}}>
              <b style={{display:'block',height:'100%',width:`${item.count/max*100}%`,background:color,borderRadius:999}}/>
            </i>
          </div>
          <span style={{fontSize:12,fontWeight:700,whiteSpace:'nowrap',fontVariantNumeric:'tabular-nums'}}>{item.count} <small style={{color:'var(--muted)',fontWeight:500}}>({pct}%)</small></span>
        </div>;
      })}
    </div>
  </div>;
}
function DonutChart({data}){const total=data.reduce((sum,x)=>sum+x.count,0),segments=[];let cursor=0;data.forEach((item,index)=>{const start=cursor,c=item.count/(total||1)*100;cursor+=c;segments.push(`${colors[index%colors.length]} ${start}% ${cursor}%`)});return data.length?<div className="donutwrap"><div className="donut" style={{background:`conic-gradient(${segments.join(',')})`}}><div><strong>{total}</strong><span>Total</span></div></div><div className="legend">{data.map((item,index)=><div key={item._id}><i style={{background:colors[index%colors.length]}}/><span>{item._id}</span><strong>{item.count}</strong></div>)}</div></div>:<Empty/>}
const isIsoDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''));
function TrendChart({data}){
  const [active,setActive]=useState(null);
  const validData=useMemo(()=>data.filter(x=>isIsoDay(x._id)).sort((a,b)=>a._id.localeCompare(b._id)),[data]);
  const max=useMemo(()=>Math.max(...validData.map(x=>x.count),1),[validData]);
  const total=useMemo(()=>validData.reduce((sum,x)=>sum+x.count,0),[validData]);
  const peak=useMemo(()=>validData.reduce((best,item)=>!best||item.count>best.count?item:best,null),[validData]);
  const points=useMemo(()=>validData.map((item,index)=>({x:validData.length===1?50:index/(validData.length-1)*100,y:88-item.count/max*72,...item})),[validData,max]);
  const move=event=>{const box=event.currentTarget.getBoundingClientRect(),ratio=Math.max(0,Math.min(1,(event.clientX-box.left)/box.width)),index=Math.round(ratio*(points.length-1));setActive(points[index])};
  const dateLabel=value=>new Date(value+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short',year:'numeric'});
  const shortDate=value=>new Date(value+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short'});
  if(!validData.length)return <Empty/>;
  if(validData.length===1){
    const single=validData[0];
    return <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,minHeight:190,padding:'20px 12px'}}>
      <div style={{fontSize:12.5,fontWeight:600,color:'var(--muted,#64748B)'}}>{dateLabel(single._id)}</div>
      <div style={{display:'flex',alignItems:'flex-end',justifyContent:'center',width:'100%',maxWidth:220,height:110,borderBottom:'1px solid var(--line,rgba(148,163,184,0.28))'}}>
        <div style={{width:56,height:`${Math.max(24,Math.min(100,single.count?88:8))}%`,borderRadius:'10px 10px 0 0',background:'linear-gradient(180deg,#FF9F43 0%,#F97316 55%,#EA580C 100%)',boxShadow:'0 8px 20px rgba(249,115,22,0.28)',display:'flex',alignItems:'flex-start',justifyContent:'center',paddingTop:8,color:'#fff',fontWeight:800,fontSize:16,fontVariantNumeric:'tabular-nums'}}>{single.count}</div>
      </div>
      <div style={{fontSize:12,fontWeight:700,color:'var(--ink,#1F2937)'}}>{single.count} {single.count===1?'interview':'interviews'} scheduled</div>
    </div>;
  }
  const avg=Math.round(total/validData.length);
  return <div className="trend interactive-trend" onMouseLeave={()=>setActive(null)}>
    <div style={{display:'flex',flexWrap:'wrap',gap:14,marginBottom:8,fontSize:12,color:'var(--muted,#64748B)'}}>
      <span>Total: <strong style={{color:'var(--ink,#1F2937)'}}>{total}</strong></span>
      <span>Avg / day: <strong style={{color:'var(--ink,#1F2937)'}}>{avg}</strong></span>
      {peak&&<span>Peak: <strong style={{color:'var(--ink,#1F2937)'}}>{peak.count}</strong> ({shortDate(peak._id)})</span>}
    </div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" onMouseMove={move} role="img" aria-label={`Interview trend chart showing ${total} total interviews across ${validData.length} days, average ${avg} per day`}>
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F97316" stopOpacity=".34"/><stop offset="1" stopColor="#F97316" stopOpacity="0"/></linearGradient></defs>
      <path className="area" d={`M ${points[0].x} 92 L ${points.map(p=>`${p.x} ${p.y}`).join(' L ')} L ${points.at(-1).x} 92 Z`}/>
      <polyline points={points.map(p=>`${p.x},${p.y}`).join(' ')} />
      {points.length<=15&&points.map(p=><circle key={p._id} cx={p.x} cy={p.y} r="1.2" fill="#F97316"/>)}
      {active&&<><line className="trend-guide" x1={active.x} y1="4" x2={active.x} y2="92"/><circle className="trend-point-halo" cx={active.x} cy={active.y} r="2.2"/><circle className="trend-point" cx={active.x} cy={active.y} r="1.15"/></>}
    </svg>
    {active&&<div className={`trend-tooltip ${active.x>78?'align-right':''}`} style={{left:`${active.x}%`,top:`${Math.max(2,active.y-9)}%`}}><span>{dateLabel(active._id)}</span><strong>{active.count} {active.count===1?'interview':'interviews'}</strong></div>}
    <div className="trendlabels">{validData.filter((_,i)=>i===0||i===validData.length-1||i===Math.floor(validData.length/2)).map(x=><span key={x._id}>{shortDate(x._id)}</span>)}</div>
  </div>;
}
function Empty({text='No data for this period'}){return <div className="bi-empty">{text}</div>}
function StaffBars({data,periodLabel}){
  const [mode,setMode]=useState('count');
  const modes=[['count',periodLabel],['todayCount','Daily (Today)'],['weekCount','Weekly (7d)'],['monthCount','Monthly (30d)']];
  const activeLabel=modes.find(([k])=>k===mode)?.[1]||periodLabel;
  const sorted=[...data].sort((a,b)=>(b[mode]||0)-(a[mode]||0));
  const max=Math.max(...sorted.map(item=>item[mode]||0),1);
  const total=sorted.reduce((sum,item)=>sum+(item[mode]||0),0);
  const contributors=sorted.filter(item=>(item[mode]||0)>0).length;
  const sumToday=sorted.reduce((sum,item)=>sum+(item.todayCount||0),0);
  const sumWeek=sorted.reduce((sum,item)=>sum+(item.weekCount||0),0);
  const sumMonth=sorted.reduce((sum,item)=>sum+(item.monthCount||0),0);
  const topStaff=[...data].sort((a,b)=>(b.monthCount||0)-(a.monthCount||0))[0];
  const pillStyle=(active)=>({padding:'5px 10px',borderRadius:999,fontSize:11.5,fontWeight:600,border:'1px solid var(--line,#FED7AA)',background:active?'linear-gradient(135deg,#FF9F43,#F97316,#EA580C)':'transparent',color:active?'#fff':'var(--muted,#64748B)',cursor:'pointer',whiteSpace:'nowrap'});
  const badgeStyle={fontSize:10.5,fontWeight:600,padding:'2px 7px',borderRadius:999,background:'var(--soft,rgba(148,163,184,0.12))',color:'var(--muted,#64748b)',whiteSpace:'nowrap'};
  return <div className="staff-support-analytics">
    <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:12}} role="group" aria-label="Staff support timeframe">
      {modes.map(([key,label])=><button key={key} type="button" style={pillStyle(mode===key)} onClick={()=>setMode(key)}>{label}</button>)}
    </div>
    <div className="staff-support-summary">
      <div><span>Total support assignments</span><strong>{total}</strong></div>
      <div><span>Active contributors</span><strong>{contributors}</strong></div>
      <div><span>Breakdown</span><strong>{activeLabel}</strong></div>
    </div>
    <div className="staffbars">{sorted.length?sorted.map(member=>{
      const value=member[mode]||0;
      const names=member.candidates||[],preview=names.slice(0,3).join(', '),more=Math.max(0,names.length-3);
      return <div key={member._id}>
        <div className="avatar soft">{member.name.slice(0,2).toUpperCase()}</div>
        <div>
          <strong>{member.name}</strong>
          <small>{preview?`${preview}${more?` +${more} more`:''}`:`No support in ${activeLabel.toLowerCase()}`}</small>
          <div style={{display:'flex',flexWrap:'wrap',gap:5,margin:'5px 0 6px'}}>
            <span style={badgeStyle}>Today: {member.todayCount||0}</span>
            <span style={badgeStyle}>7d: {member.weekCount||0}</span>
            <span style={badgeStyle}>30d: {member.monthCount||0}</span>
          </div>
          <i><b style={{width:`${value/max*100}%`}}/></i>
        </div>
        <span>{value}</span>
      </div>
    }):<Empty text="No active staff"/>}</div>
    {sorted.length>0&&<div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:8,marginTop:14}}>
      <div style={{padding:'10px 12px',borderRadius:12,background:'var(--soft,rgba(148,163,184,0.08))',border:'1px solid var(--line,rgba(148,163,184,0.18))'}}>
        <small style={{display:'block',fontSize:10.5,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>Today · 7d · 30d</small>
        <strong style={{display:'block',fontSize:13.5,marginTop:2,fontVariantNumeric:'tabular-nums'}}>{sumToday} · {sumWeek} · {sumMonth}</strong>
      </div>
      <div style={{padding:'10px 12px',borderRadius:12,background:'var(--soft,rgba(148,163,184,0.08))',border:'1px solid var(--line,rgba(148,163,184,0.18))'}}>
        <small style={{display:'block',fontSize:10.5,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>Top (30d)</small>
        <strong style={{display:'block',fontSize:13.5,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={topStaff?.name}>{topStaff?.name||'—'}</strong>
      </div>
      <div style={{padding:'10px 12px',borderRadius:12,background:'var(--soft,rgba(148,163,184,0.08))',border:'1px solid var(--line,rgba(148,163,184,0.18))'}}>
        <small style={{display:'block',fontSize:10.5,fontWeight:700,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>Avg / staff (30d)</small>
        <strong style={{display:'block',fontSize:15,marginTop:2,fontVariantNumeric:'tabular-nums'}}>{sorted.length?Math.round(sumMonth/sorted.length):0}</strong>
      </div>
    </div>}
  </div>
}
