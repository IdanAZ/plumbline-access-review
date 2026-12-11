"""Synthetic dataset for Plumbline · Access Review & SoD Analytics.
Fictional company "Carmel Ridge Financial". All people, accounts and numbers are invented.
Run: python3 gen/generate.py  -> writes site/data/*.csv and site/data/bundle.json
"""
import csv, json, random, os, zlib, datetime as dt
from collections import defaultdict

R = random.Random(20261211)
OUT = os.path.join(os.path.dirname(__file__), '..', 'site', 'data')
os.makedirs(OUT, exist_ok=True)
NOW = dt.datetime(2026, 12, 11, 12, 0)
D = lambda s: dt.datetime.fromisoformat(s)
def iso(d): return d.strftime('%Y-%m-%d') if d else ''
def isots(d): return d.strftime('%Y-%m-%d %H:%M:%S') if d else ''

FIRST = """Noa Yael Tamar Maya Shira Lior Adi Roni Dana Michal Neta Hila Inbar Keren Talia Orly Gal Sivan Efrat Rachel
Avi Daniel Itai Omer Yonatan Eitan Amit Nadav Guy Ido Yoav Tomer Erez Ariel Ron Uri Matan Assaf Ben Elad
Sarah Emma Olivia Ava Mia Grace Leah Hannah Chloe Zoe Ethan Noah Liam Lucas Adam Jacob David Samuel Owen Leo
Priya Ananya Mei Yuki Sofia Elena Ines Nadia Layla Amira Rami Karim Omar Hugo Mateo Diego Marco Pavel Ivan Tomas""".split()
LAST = """Levi Cohen Mizrahi Peretz Biton Dahan Avraham Friedman Azulay Malka Katz Shapiro Ben-David Golan Sasson Hadad Amar
Ohana Navon Segal Barak Kaplan Rosen Adler Weiss Stern Brenner Carmi Tal Harel Oren Shamir Lavi Ronen Eshel
Turner Brooks Hayes Morgan Reed Foster Ellis Bennett Grant Porter Walsh Hughes Quinn Sutton Marsh Fleming
Rao Iyer Tanaka Sato Rossi Moreau Novak Haddad Nasser Silva Costa Lindqvist Berg Kowalski Petrov Duarte""".split()

# --- org design: department -> teams (team, size, role key) ---
ORG = [
 ('Finance', [('General Ledger',26,'gl'),('Financial Reporting',18,'fr'),('Accounts Payable',34,'ap'),('Procurement',20,'proc')]),
 ('Treasury', [('Treasury Front Office',14,'trs_fo'),('Treasury Back Office',14,'trs_bo')]),
 ('Payments Operations', [('Payment Processing',36,'pay_proc'),('Payment Approvals',16,'pay_appr')]),
 ('People & Payroll', [('HR Operations',18,'hrops'),('Payroll',12,'payroll'),('Compensation',8,'comp')]),
 ('Sales', [('Commercial Banking Sales',70,'sales'),('Client Onboarding',34,'onb')]),
 ('Customer Service', [('Contact Center',120,'cs'),('Client Servicing',48,'csvc')]),
 ('Technology', [('Infrastructure',24,'infra'),('Identity & Access',10,'iam'),('Service Desk',22,'desk'),('Database Administration',9,'dba'),('Platform Engineering',40,'plat'),('Application Development',84,'dev')]),
 ('Data & Analytics', [('Analytics',28,'ana'),('Data Engineering',16,'de')]),
 ('Risk & Compliance', [('Compliance',18,'compl'),('Internal Audit',10,'audit'),('Operational Risk',10,'oprisk')]),
 ('Executive Office', [('Executive Office',9,'exec')]),
]
LOC = ['Tel Aviv HQ','Tel Aviv HQ','Tel Aviv HQ','Haifa','Be\'er Sheva','Remote']

APPS = [
 # app_id, name, category, criticality, sox
 ('AD','Corporate Directory (AD)','Directory','critical',1),
 ('ENTRA','Cloud Identity (Entra ID)','Directory','critical',1),
 ('ERP','Ledger ERP','ERP','high',1),
 ('GL','FinCore General Ledger','Finance','critical',1),
 ('HR','PeopleHub HRIS','HR system','high',1),
 ('CRM','Clientele CRM','CRM','medium',0),
 ('PAY','PayStream Payments','Payments','critical',1),
 ('TRS','Harbor Treasury','Treasury','critical',1),
 ('DB','Data Admin Console','DB / admin console','critical',1),
]
# ent code -> (app, name, privileged, risk 1-4, description)
ENTS = [
 ('AD-USERS','AD','Domain Users',0,1,'Standard domain sign-in'),
 ('AD-VPN','AD','VPN Users',0,1,'Remote network access'),
 ('AD-FSFIN','AD','File Share · Finance (RW)',0,2,'Read/write on finance shares'),
 ('AD-PWRESET','AD','Helpdesk Password Reset',0,2,'Reset non-admin passwords'),
 ('AD-ACCTOPS','AD','Account Operators',1,3,'Create and modify domain accounts'),
 ('AD-SRVOPS','AD','Server Operators',1,3,'Log on to and manage servers'),
 ('AD-DA','AD','Domain Admins',1,4,'Full control of the domain'),
 ('EN-LIC','ENTRA','Workplace E5 License',0,1,'Mail, docs, collaboration'),
 ('EN-GREADER','ENTRA','Global Reader',0,2,'Read all tenant settings'),
 ('EN-UADMIN','ENTRA','User Administrator',1,3,'Manage users and groups'),
 ('EN-CAADMIN','ENTRA','Conditional Access Administrator',1,3,'Change sign-in policies'),
 ('EN-PRA','ENTRA','Privileged Role Administrator',1,4,'Assign any admin role'),
 ('ERP-VIEW','ERP','ERP Viewer',0,1,'Read-only ERP access'),
 ('ERP-VENDOR','ERP','Vendor Master Maintain',0,3,'Create and edit suppliers and their bank accounts'),
 ('ERP-POCREATE','ERP','Purchase Order Create',0,2,'Raise purchase orders'),
 ('ERP-POAPPR','ERP','Purchase Order Approve',0,3,'Approve purchase orders'),
 ('ERP-INV','ERP','Invoice Entry',0,2,'Enter supplier invoices'),
 ('ERP-GR','ERP','Goods Receipt',0,1,'Confirm received goods'),
 ('ERP-ADMIN','ERP','ERP Configuration Admin',1,4,'Change ERP configuration'),
 ('GL-INQ','GL','GL Inquiry',0,1,'Read balances and journals'),
 ('GL-POST','GL','Journal Entry Post',0,3,'Post manual journal entries'),
 ('GL-APPR','GL','Journal Entry Approve',0,3,'Approve manual journals'),
 ('GL-CLOSE','GL','Period Close',0,3,'Open and close accounting periods'),
 ('GL-COA','GL','Chart of Accounts Admin',1,4,'Change the chart of accounts'),
 ('HR-ESS','HR','Employee Self-Service',0,1,'Own profile and payslips'),
 ('HR-MSS','HR','Manager Self-Service',0,1,'Team profiles and approvals'),
 ('HR-HIRE','HR','Hire / Terminate Worker',0,3,'Create and end employment records'),
 ('HR-COMP','HR','Compensation Edit',0,3,'Change salaries and bonuses'),
 ('HR-PAYRUN','HR','Payroll Run',0,3,'Calculate and submit payroll'),
 ('HR-ADMIN','HR','HRIS Admin',1,4,'Full HRIS administration'),
 ('CRM-USER','CRM','CRM User',0,1,'Work with client records'),
 ('CRM-AM','CRM','Account Manager',0,2,'Own client relationships'),
 ('CRM-BANK','CRM','Edit Client Bank Details',0,3,'Change client payout accounts'),
 ('CRM-EXPORT','CRM','Export Client Data',0,3,'Bulk export of client records'),
 ('CRM-ADMIN','CRM','CRM Admin',1,4,'Full CRM administration'),
 ('PAY-INQ','PAY','Payment Inquiry',0,1,'Look up payments'),
 ('PAY-CREATE','PAY','Payment Create',0,3,'Create outgoing payments'),
 ('PAY-APPR','PAY','Payment Approve',0,3,'Approve outgoing payments'),
 ('PAY-REL','PAY','Payment Release',0,4,'Release approved payments to the network'),
 ('PAY-BENE','PAY','Beneficiary Maintain',0,3,'Add and edit payees'),
 ('PAY-ADMIN','PAY','PayStream Admin',1,4,'Full payments administration'),
 ('TRS-VIEW','TRS','Treasury Viewer',0,1,'Read positions and limits'),
 ('TRS-TRADE','TRS','Trade Entry',0,3,'Book FX and money-market trades'),
 ('TRS-CONF','TRS','Trade Confirmation',0,3,'Confirm and settle trades'),
 ('TRS-LIMITS','TRS','Limits Admin',1,4,'Change counterparty limits'),
 ('DB-REPLICA','DB','Read Replica Query',0,1,'Query the reporting replica'),
 ('DB-PRODR','DB','Production Read',0,2,'Read production databases'),
 ('DB-PRODW','DB','Production Write',1,4,'Write to production databases'),
 ('DB-SCHEMA','DB','Schema Change',1,3,'Run DDL in production'),
 ('DB-SUPER','DB','DBA Superuser',1,4,'Unrestricted database superuser'),
]
ENT = {e[0]: e for e in ENTS}
BIRTH = ['AD-USERS','AD-VPN','EN-LIC','HR-ESS']
ROLES = {
 'gl':['ERP-VIEW','GL-INQ','GL-POST','AD-FSFIN'], 'fr':['GL-INQ','ERP-VIEW','AD-FSFIN'],
 'ap':['ERP-VIEW','ERP-INV','ERP-GR','PAY-INQ','AD-FSFIN'], 'proc':['ERP-VIEW','ERP-POCREATE','ERP-GR'],
 'trs_fo':['TRS-VIEW','TRS-TRADE'], 'trs_bo':['TRS-VIEW','TRS-CONF','PAY-INQ'],
 'pay_proc':['PAY-INQ','PAY-CREATE','PAY-BENE'], 'pay_appr':['PAY-INQ','PAY-APPR','PAY-REL'],
 'hrops':['HR-HIRE'], 'payroll':['HR-PAYRUN','GL-INQ'], 'comp':['HR-COMP'],
 'sales':['CRM-USER','CRM-AM'], 'onb':['CRM-USER','CRM-BANK'], 'cs':['CRM-USER'], 'csvc':['CRM-USER','CRM-BANK','PAY-INQ'],
 'infra':['AD-SRVOPS','DB-REPLICA'], 'iam':['AD-ACCTOPS','EN-UADMIN','EN-GREADER'], 'desk':['AD-PWRESET'],
 'dba':['DB-PRODR','DB-PRODW','DB-SCHEMA'], 'plat':['DB-REPLICA','DB-PRODR'], 'dev':['DB-REPLICA'],
 'ana':['DB-REPLICA','GL-INQ','CRM-USER'], 'de':['DB-REPLICA','DB-PRODR'],
 'compl':['GL-INQ','PAY-INQ','CRM-USER','EN-GREADER'], 'audit':['GL-INQ','PAY-INQ','ERP-VIEW','TRS-VIEW'], 'oprisk':['GL-INQ','PAY-INQ'],
 'exec':['GL-INQ'],
}
LEAD_EXTRA = {'gl':['GL-APPR'],'fr':['GL-CLOSE','GL-APPR'],'ap':['ERP-POAPPR'],'proc':['ERP-POAPPR','ERP-VENDOR'],'trs_bo':['PAY-REL'],
 'pay_proc':['PAY-APPR'],'hrops':['HR-ADMIN'],'payroll':['HR-COMP'],'iam':['EN-PRA','EN-CAADMIN'],'infra':['AD-DA'],'dba':['DB-SUPER'],
 'sales':['CRM-EXPORT'],'plat':['DB-PRODW']}
ROLE_NAMES = {k: f"RL-{k.upper().replace('_','-')}" for k in ROLES}
ROLE_TITLE = {'gl':'GL Accountant','fr':'Reporting Analyst','ap':'AP Specialist','proc':'Buyer','trs_fo':'Treasury Dealer','trs_bo':'Treasury Operations Analyst',
 'pay_proc':'Payments Officer','pay_appr':'Payments Approver','hrops':'HR Generalist','payroll':'Payroll Specialist','comp':'Compensation Analyst',
 'sales':'Relationship Manager','onb':'Onboarding Specialist','cs':'Contact Center Agent','csvc':'Client Servicing Officer','infra':'Systems Engineer',
 'iam':'IAM Engineer','desk':'Service Desk Analyst','dba':'Database Administrator','plat':'Platform Engineer','dev':'Software Engineer',
 'ana':'Data Analyst','de':'Data Engineer','compl':'Compliance Officer','audit':'Internal Auditor','oprisk':'Risk Analyst','exec':'Executive Assistant'}

used_names=set()
def person_name():
    while True:
        n=f"{R.choice(FIRST)} {R.choice(LAST)}"
        if n not in used_names: used_names.add(n); return n

identities=[]; seq=[1000]
def new_identity(dept, team, title, mgr, rolekey, etype='Employee'):
    seq[0]+=1; iid=f"ID-{seq[0]}"; name=person_name(); f,l=name.split(' ',1)
    hire=NOW - dt.timedelta(days=R.randint(60, 4200))
    rec=dict(identity_id=iid, employee_no=f"E{40000+seq[0]}", full_name=name,
             email=f"{f.lower()}.{l.lower().replace('-','')}@carmelridge.example", department=dept, team=team, job_title=title,
             location=R.choice(LOC), manager_id=mgr or '', employment_type=etype, hire_date=iso(hire), termination_date='', status='Active',
             cost_center=f"CC-{zlib.crc32(team.encode())%900+100}", _role=rolekey, _lead=False)
    identities.append(rec); return rec

ceo=new_identity('Executive Office','Executive Office','Chief Executive Officer',None,'exec'); ceo['_lead']=True
heads={}
for dept,teams in ORG:
    if dept=='Executive Office': continue
    h=new_identity(dept, teams[0][0], f"Head of {dept}", ceo['identity_id'], teams[0][2]); h['_lead']=True; heads[dept]=h
for dept,teams in ORG:
    for team,size,rk in teams:
        if dept=='Executive Office':
            for _ in range(size-1): new_identity(dept,team,ROLE_TITLE[rk],ceo['identity_id'],rk)
            continue
        lead=new_identity(dept,team,f"{team} Manager",heads[dept]['identity_id'],rk); lead['_lead']=True
        n=size-1; sub=None
        if size>=40:  # second-level team leads
            sub=[new_identity(dept,team,f"{team} Team Lead",lead['identity_id'],rk) for _ in range(size//25)]
            for s in sub: s['_lead']=True
        for i in range(n - (len(sub) if sub else 0)):
            mgr=(R.choice(sub) if sub else lead)['identity_id']
            et='Contractor' if R.random()<0.08 else 'Employee'
            new_identity(dept,team,ROLE_TITLE[rk]+(' (Contractor)' if et=='Contractor' else ''),mgr,rk,et)
print('identities', len(identities))
# leavers: ~5% terminated recently
for p in R.sample([x for x in identities if not x['_lead']], 38):
    p['status']='Terminated'; p['termination_date']=iso(NOW-dt.timedelta(days=R.randint(5,160)))
for p in R.sample([x for x in identities if x['status']=='Active' and not x['_lead']], 9):
    p['status']='On leave'
byid={p['identity_id']:p for p in identities}

# app owners (business owners)
def pick(team, lead=True):
    c=[p for p in identities if p['team']==team and p['job_title'].endswith('Manager') and p['status']=='Active']; return c[0]['identity_id']
APP_OWNER={'AD':pick('Identity & Access'),'ENTRA':pick('Identity & Access'),'ERP':pick('Procurement'),'GL':pick('General Ledger'),
 'HR':pick('HR Operations'),'CRM':pick('Commercial Banking Sales'),'PAY':pick('Payment Approvals'),'TRS':pick('Treasury Back Office'),'DB':pick('Database Administration')}

# --- grants: identity -> {ent: (via, granted_at)} ---
grants=defaultdict(dict)
for p in identities:
    rk=p['_role']; hire=D(p['hire_date'])
    for e in BIRTH: grants[p['identity_id']][e]=('birthright',hire)
    if p['_lead']: grants[p['identity_id']]['HR-MSS']=('birthright',hire)
    for e in ROLES[rk]: grants[p['identity_id']][e]=('role',hire+dt.timedelta(days=R.randint(0,30)))
    if p['_lead']:
        for e in LEAD_EXTRA.get(rk,[]): grants[p['identity_id']][e]=('request',hire+dt.timedelta(days=R.randint(30,600)))
    # extra requested access (some of it drift)
    pool=['ERP-VIEW','GL-INQ','PAY-INQ','CRM-USER','DB-REPLICA','TRS-VIEW','EN-GREADER','AD-FSFIN','CRM-EXPORT','DB-PRODR','ERP-INV','GL-POST']
    for e in R.sample(pool, R.choice([0,0,0,1,1,2])):
        if e not in grants[p['identity_id']]: grants[p['identity_id']][e]=('request',NOW-dt.timedelta(days=R.randint(20,900)))
    if R.random()<0.025:
        e=R.choice(['DB-PRODW','AD-SRVOPS','ERP-ADMIN','CRM-ADMIN','PAY-ADMIN','GL-COA','TRS-LIMITS','AD-DA'])
        grants[p['identity_id']][e]=('direct',NOW-dt.timedelta(days=R.randint(30,700)))

SOD=[
 ('SOD-01','Supplier setup vs payment release','ERP-VENDOR','PAY-REL','critical','One person could create a fake supplier and pay it.','Dual release above 50k; weekly supplier-bank-change report'),
 ('SOD-02','Raise vs approve purchase orders','ERP-POCREATE','ERP-POAPPR','high','Self-approval of purchases.','ERP blocks approving own PO'),
 ('SOD-03','Post vs approve journals','GL-POST','GL-APPR','high','Manual journals could be posted and approved by the same person.','Journal approval log reviewed monthly'),
 ('SOD-04','Create vs approve payments','PAY-CREATE','PAY-APPR','critical','One person could create and approve an outgoing payment.','None'),
 ('SOD-05','Edit payees vs approve payments','PAY-BENE','PAY-APPR','critical','Payee bank details could be changed and the payment approved.','Payee changes call-back verified'),
 ('SOD-06','Hire vs run payroll','HR-HIRE','HR-PAYRUN','high','A ghost employee could be created and paid.','Payroll variance report to CFO'),
 ('SOD-07','Change salaries vs run payroll','HR-COMP','HR-PAYRUN','high','Salary changes could be paid out without a second check.','None'),
 ('SOD-08','Client bank details vs payment release','CRM-BANK','PAY-REL','high','Client payout account could be redirected and released.','None'),
 ('SOD-09','Book vs confirm trades','TRS-TRADE','TRS-CONF','critical','Front office could confirm its own trades.','None'),
 ('SOD-10','DB superuser vs journal posting','DB-SUPER','GL-POST','high','Ledger data could be changed outside the application.','DB activity monitoring'),
 ('SOD-11','Invoice entry vs payment approval','ERP-INV','PAY-APPR','medium','Invoices could be entered and paid by the same person.','Three-way match in ERP'),
]
# inject SoD conflicts
active=[p for p in identities if p['status']!='Terminated']
inj={'SOD-01':5,'SOD-02':4,'SOD-03':6,'SOD-04':7,'SOD-05':5,'SOD-06':3,'SOD-07':2,'SOD-08':4,'SOD-09':3,'SOD-10':2,'SOD-11':5}
for r in SOD:
    a,b=r[2],r[3]
    holders=[p for p in identities if a in grants[p['identity_id']] and b not in grants[p['identity_id']]]
    for p in R.sample(holders, min(inj[r[0]], len(holders))):
        grants[p['identity_id']][b]=('request',NOW-dt.timedelta(days=R.randint(15,500)))

# --- accounts ---
accounts=[]; acct_of={}; aseq=[0]
def uname(p, app):
    f,l=p['full_name'].lower().split(' ',1); l=l.replace('-','')
    return {'AD':f"{f[0]}{l}",'ENTRA':p['email'],'DB':f"{f}_{l}"[:16]}.get(app, f"{f}.{l}")
def mk_account(app, iid, username, atype, status, created, last_login):
    aseq[0]+=1; aid=f"AC-{aseq[0]:05d}"
    accounts.append(dict(account_id=aid, app_id=app, identity_id=iid or '', username=username, account_type=atype, status=status,
        created_at=iso(created), last_login_at=iso(last_login) if last_login else '')); return aid

dormant_people=set(R.sample([p['identity_id'] for p in identities if p['status']=='Active'], 26))
for p in identities:
    apps=sorted({ENT[e][1] for e in grants[p['identity_id']]})
    for app in apps:
        created=min(g[1] for e,g in grants[p['identity_id']].items() if ENT[e][1]==app)
        if p['status']=='Terminated':
            term=D(p['termination_date']); still=R.random()<0.35 and app not in ('ENTRA',)
            status='Enabled' if still else 'Disabled'
            ll=term-dt.timedelta(days=R.randint(0,10))
        else:
            status='Enabled'
            if p['status']=='On leave': ll=NOW-dt.timedelta(days=R.randint(60,200))
            elif p['identity_id'] in dormant_people and app not in ('AD','ENTRA'): ll=NOW-dt.timedelta(days=R.randint(95,400))
            elif R.random()<0.06 and app not in ('AD','ENTRA'): ll=NOW-dt.timedelta(days=R.randint(91,300))
            else: ll=NOW-dt.timedelta(days=R.randint(0,25), hours=R.randint(0,20))
        ll=max(ll, created)
        acct_of[(p['identity_id'],app)]=mk_account(app,p['identity_id'],uname(p,app),'User',status,created,ll)

# orphan accounts (no matching identity) and service accounts
orphans=[]
ORPH_NAMES=['temp.vendor{0}','olduser{0}','test_{0}','contractor{0}','migr_user{0}','qa.tester{0}','ext.audit{0}','trainee{0}']
orph_ents={'AD':['AD-USERS','AD-VPN','AD-FSFIN','AD-SRVOPS'],'ERP':['ERP-VIEW','ERP-VENDOR','ERP-INV'],'GL':['GL-INQ','GL-POST'],'PAY':['PAY-INQ','PAY-CREATE','PAY-REL'],
 'CRM':['CRM-USER','CRM-EXPORT'],'DB':['DB-REPLICA','DB-PRODW'],'TRS':['TRS-VIEW'],'HR':['HR-ESS'],'ENTRA':['EN-LIC','EN-GREADER']}
for i in range(34):
    app=R.choice(['AD','AD','ERP','GL','PAY','CRM','DB','DB','TRS','ENTRA'])
    created=NOW-dt.timedelta(days=R.randint(200,1800)); ll=created+dt.timedelta(days=R.randint(10,150)) if R.random()<0.8 else None
    if ll and ll>NOW: ll=NOW-dt.timedelta(days=200)
    aid=mk_account(app,'',R.choice(ORPH_NAMES).format(R.randint(1,99)),'User','Enabled',created,ll)
    ents=R.sample(orph_ents[app], R.randint(1,min(2,len(orph_ents[app]))))
    orphans.append((aid,app,ents,created,ll))
SVC=[('AD','svc_backup',['AD-SRVOPS']),('AD','svc_scanner',['AD-USERS']),('AD','svc_sync',['AD-ACCTOPS']),('DB','svc_etl_loader',['DB-PRODW']),('DB','svc_reporting',['DB-REPLICA']),
 ('PAY','svc_swift_gateway',['PAY-REL']),('ERP','svc_ap_import',['ERP-INV']),('GL','svc_gl_interface',['GL-POST']),('HR','svc_payroll_feed',['HR-PAYRUN']),
 ('CRM','svc_marketing_sync',['CRM-EXPORT']),('TRS','svc_rates_feed',['TRS-VIEW']),('ENTRA','svc_provisioning',['EN-UADMIN']),('DB','svc_legacy_batch',['DB-SUPER'])]
svc_rows=[]
for app,u,ents in SVC:
    created=NOW-dt.timedelta(days=R.randint(300,2500))
    ll=NOW-dt.timedelta(days=R.randint(0,2)) if u!='svc_legacy_batch' else NOW-dt.timedelta(days=410)
    aid=mk_account(app,'',u,'Service','Enabled',created,ll); svc_rows.append((aid,app,ents,created,ll))

# --- account_entitlements ---
assign=[]
def add_assign(aid, ent, via, granted, last_used):
    assign.append(dict(assignment_id=f"AS-{len(assign)+1:06d}", account_id=aid, entitlement_id=ent, granted_via=via,
        granted_at=iso(granted), last_used_at=iso(last_used) if last_used else ''))
acc_by_id={a['account_id']:a for a in accounts}
for p in identities:
    for e,(via,g) in grants[p['identity_id']].items():
        aid=acct_of[(p['identity_id'],ENT[e][1])]; ll=acc_by_id[aid]['last_login_at']; ll=D(ll) if ll else None
        lu=None
        if ll:
            if ENT[e][4]>=3 and R.random()<0.18: lu=ll-dt.timedelta(days=R.randint(95,300))   # unused privileged right
            elif via=='request' and R.random()<0.15: lu=ll-dt.timedelta(days=R.randint(100,500))
            else: lu=ll-dt.timedelta(days=R.randint(0,6))
            lu=max(lu,g) if lu<g and R.random()<0.5 else lu
            if lu<g: lu=None
        add_assign(aid,e,via,g,lu)
for aid,app,ents,created,ll in orphans:
    for e in ents: add_assign(aid,e,'direct',created,ll)
for aid,app,ents,created,ll in svc_rows:
    for e in ents: add_assign(aid,e,'direct',created,ll)

# --- campaign items: Q4 2026 SOX user access review ---
CAMP='UAR-2026-Q4'; LAUNCH=D('2026-11-30T09:00')
BIRTH_SET=set(BIRTH)|{'HR-MSS','ERP-VIEW','GL-INQ','PAY-INQ','TRS-VIEW','CRM-USER','DB-REPLICA','ERP-GR'}
# peer coverage per team
team_members=defaultdict(list)
for p in identities:
    if p['status']!='Terminated': team_members[p['team']].append(p['identity_id'])
def peer(iid, ent):
    p=byid.get(iid)
    if not p: return (0,0)
    peers=[x for x in team_members[p['team']] if x!=iid]
    return (sum(1 for x in peers if ent in grants[x]), len(peers))
held=defaultdict(set)
for p in identities: held[p['identity_id']]=set(grants[p['identity_id']])
sod_hits=defaultdict(list)
for r in SOD:
    for iid,s in held.items():
        if r[2] in s and r[3] in s: sod_hits[(iid,r[2])].append(r[0]); sod_hits[(iid,r[3])].append(r[0])

items=[]
for a in assign:
    acc=acc_by_id[a['account_id']]; e=ENT[a['entitlement_id']]; app=acc['app_id']
    if not dict((x[0],x[4]) for x in APPS)[app]: continue
    if a['entitlement_id'] in BIRTH_SET and acc['identity_id'] and byid[acc['identity_id']]['status']!='Terminated' and acc['account_type']=='User': continue
    iid=acc['identity_id']; p=byid.get(iid)
    flags=[]
    orphan = (not iid and acc['account_type']=='User')
    terminated = bool(p and p['status']=='Terminated' and acc['status']=='Enabled')
    if terminated and acc['status']=='Disabled': pass
    if p and p['status']=='Terminated' and acc['status']=='Disabled': continue
    lu=a['last_used_at']; ll=acc['last_login_at']
    dormant = (not lu) or (NOW-D(lu)).days>90
    priv = e[3]==1 or e[4]==4
    sod = sod_hits.get((iid,e[0]),[]) if iid else []
    if acc['account_type']=='Service' and e[0] in ('DB-SUPER','PAY-REL','GL-POST','AD-ACCTOPS','DB-PRODW','EN-UADMIN','HR-PAYRUN'): priv=True
    pc,pn=peer(iid,e[0]) if iid else (0,0)
    outlier = bool(iid) and pn>=6 and pc/pn<0.08
    if priv: flags.append('privileged')
    if dormant: flags.append('dormant')
    if orphan: flags.append('orphan')
    if terminated: flags.append('leaver')
    if sod: flags.append('sod')
    if outlier: flags.append('outlier')
    if acc['account_type']=='Service': flags.append('service')
    score = e[4]*8 + (14 if priv else 0) + (12 if dormant else 0) + (26 if orphan else 0) + (30 if terminated else 0) + (20 if sod else 0) + (6 if outlier else 0) + (4 if p and p['employment_type']=='Contractor' else 0) + (6 if acc['account_type']=='Service' and priv else 0)
    score=min(99, score)
    if orphan or acc['account_type']=='Service' or terminated or not p or not p['manager_id']:
        reviewer=APP_OWNER[app]; rtype='App owner'
    else:
        reviewer=p['manager_id']; rtype='Manager'
    items.append(dict(item_id=f"RI-{len(items)+1:05d}", campaign_id=CAMP, assignment_id=a['assignment_id'], account_id=acc['account_id'],
        identity_id=iid, entitlement_id=e[0], app_id=app, reviewer_id=reviewer, reviewer_type=rtype, risk_score=score,
        risk_band='critical' if score>=62 else 'high' if score>=44 else 'medium' if score>=26 else 'low',
        flags='|'.join(flags), sod_rules='|'.join(sorted(set(sod))), peer_count=pc, peer_total=pn, assigned_at='', due_at=''))
print('items', len(items))

# Demo reviewer: Payment Processing manager -> shown as "you"; leave undecided.
demo_rev=pick('Payment Processing')
# waves of assignment per reviewer
revs=sorted({i['reviewer_id'] for i in items})
wave={}
for r in revs:
    wave[r]=R.choice([0,0,1,1,1,2,2])
wave[demo_rev]=1
WAVES=[(LAUNCH,LAUNCH+dt.timedelta(days=10)),(D('2026-12-03T09:00'),D('2026-12-13T18:00')),(D('2026-12-07T09:00'),D('2026-12-17T18:00'))]
for it in items:
    w=WAVES[wave[it['reviewer_id']]]; it['assigned_at']=isots(w[0]); it['due_at']=isots(w[1])

# seed decisions (history up to NOW)
decisions=[]
rev_pace={r:(R.choice([0.9,0.95,1.0,1.0,0.85]) if wave[r]==0 else R.choice([0.3,0.5,0.6,0.75,0.9,1.0]) if wave[r]==1 else R.choice([0.1,0.25,0.4,0.5])) for r in revs}
rev_pace[demo_rev]=0.0
# a few laggards with nothing done in wave 0 -> overdue
for r in R.sample([r for r in revs if wave[r]==0 and r!=demo_rev], 3): rev_pace[r]=R.choice([0.0,0.3])
for it in items:
    r=it['reviewer_id']; pace=rev_pace[r]
    hi=it['risk_score']>=70
    if R.random() < pace*(0.6 if hi else 1.0):
        start=D(it['assigned_at']); end=min(NOW, D(it['due_at'])+dt.timedelta(days=1))
        t=start+dt.timedelta(seconds=R.randint(0,int((end-start).total_seconds())))
        f=it['flags']
        p_rev=0.55 if ('orphan' in f or 'leaver' in f) else 0.3 if 'dormant' in f else 0.2 if 'sod' in f else 0.06
        x=R.random()
        dec='revoke' if x<p_rev else 'delegate' if x<p_rev+0.02 else 'approve'
        cm={'revoke':R.choice(['No longer needed for the role','Moved teams in Q3','Unused for months','Leaver – remove','Not recognised']),
            'approve':R.choice(['','','','Required for daily work','Covered by role','Approved – backup approver']),
            'delegate':'Better known by the team lead'}[dec]
        decisions.append(dict(item_id=it['item_id'], decision=dec, decided_by=r, decided_at=isots(t), comment=cm,
                              delegate_to=(byid[r]['manager_id'] if dec=='delegate' else '')))
print('seed decisions', len(decisions))
# remediation tickets for seeded revokes
remed=[]
for d_ in decisions:
    if d_['decision']!='revoke': continue
    t=D(d_['decided_at']); age=(NOW-t).days
    if age>=5: st=R.choice(['Verified','Verified','Verified','Removed'])
    elif age>=2: st=R.choice(['Removed','Ticket open','Ticket open','Verified'])
    else: st=R.choice(['Queued','Ticket open'])
    if age>6 and R.random()<0.2: st='Ticket open'  # breached SLA
    remed.append(dict(ticket_id=f"REM-{4100+len(remed)}", item_id=d_['item_id'], status=st, opened_at=isots(t+dt.timedelta(hours=2)) if st!='Queued' else '',
        sla_due=isots(t+dt.timedelta(days=5)), closed_at=isots(min(NOW,t+dt.timedelta(days=R.randint(1,4)))) if st in ('Removed','Verified') else ''))
campaigns=[
 dict(campaign_id='UAR-2026-Q2',name='Q2 2026 SOX User Access Review',type='User access',status='Closed',launched_at='2026-05-31',due_at='2026-06-21',closed_at='2026-06-24',items=2391,completed_pct=100,revoked_pct=7.9,on_time_pct=91.2),
 dict(campaign_id='PAR-2026-Q3',name='Q3 2026 Privileged Access Review',type='Privileged',status='Closed',launched_at='2026-08-31',due_at='2026-09-14',closed_at='2026-09-15',items=412,completed_pct=100,revoked_pct=12.4,on_time_pct=96.8),
 dict(campaign_id=CAMP,name='Q4 2026 SOX User Access Review',type='User access',status='Active',launched_at='2026-11-30',due_at='2026-12-21',closed_at='',items=len(items),completed_pct=round(100*len(decisions)/len(items),1),revoked_pct='',on_time_pct=''),
]

# --- write CSVs ---
def wcsv(name, rows, cols):
    with open(os.path.join(OUT,name),'w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=cols,extrasaction='ignore'); w.writeheader(); [w.writerow(r) for r in rows]
IDC=['identity_id','employee_no','full_name','email','department','team','job_title','location','manager_id','employment_type','hire_date','termination_date','status','cost_center']
wcsv('identities.csv',identities,IDC)
apps_rows=[dict(app_id=a[0],name=a[1],category=a[2],criticality=a[3],sox_in_scope=a[4],owner_id=APP_OWNER[a[0]]) for a in APPS]
wcsv('applications.csv',apps_rows,['app_id','name','category','criticality','sox_in_scope','owner_id'])
ent_rows=[dict(entitlement_id=e[0],app_id=e[1],name=e[2],privileged=e[3],risk_level=e[4],description=e[5],owner_id=APP_OWNER[e[1]]) for e in ENTS]
wcsv('entitlements.csv',ent_rows,['entitlement_id','app_id','name','privileged','risk_level','description','owner_id'])
wcsv('accounts.csv',accounts,['account_id','app_id','identity_id','username','account_type','status','created_at','last_login_at'])
wcsv('account_entitlements.csv',assign,['assignment_id','account_id','entitlement_id','granted_via','granted_at','last_used_at'])
role_rows=[dict(role_id=ROLE_NAMES[k],name=ROLE_TITLE[k]+' role',team=next(t for d_,ts in ORG for t,_,rk in ts if rk==k)) for k in ROLES]
wcsv('roles.csv',role_rows,['role_id','name','team'])
wcsv('role_entitlements.csv',[dict(role_id=ROLE_NAMES[k],entitlement_id=e) for k,v in ROLES.items() for e in v],['role_id','entitlement_id'])
sod_rows=[dict(rule_id=r[0],name=r[1],entitlement_a=r[2],entitlement_b=r[3],severity=r[4],risk=r[5],mitigating_control=r[6]) for r in SOD]
wcsv('sod_rules.csv',sod_rows,['rule_id','name','entitlement_a','entitlement_b','severity','risk','mitigating_control'])
wcsv('campaigns.csv',campaigns,list(campaigns[0].keys()))
IC=['item_id','campaign_id','assignment_id','account_id','identity_id','entitlement_id','app_id','reviewer_id','reviewer_type','risk_score','risk_band','flags','sod_rules','peer_count','peer_total','assigned_at','due_at']
wcsv('review_items.csv',items,IC)
wcsv('decisions_seed.csv',decisions,['item_id','decision','decided_by','decided_at','comment','delegate_to'])
wcsv('remediation_seed.csv',remed,['ticket_id','item_id','status','opened_at','sla_due','closed_at'])

def tbl(rows, cols): return {'cols':cols,'rows':[[r.get(c,'') for c in cols] for r in rows]}
bundle=dict(meta=dict(company='Carmel Ridge Financial',now=isots(NOW),campaign=CAMP,demo_reviewer=demo_rev,generated='synthetic'),
 identities=tbl(identities,IDC), apps=tbl(apps_rows,['app_id','name','category','criticality','sox_in_scope','owner_id']),
 entitlements=tbl(ent_rows,['entitlement_id','app_id','name','privileged','risk_level','description','owner_id']),
 accounts=tbl(accounts,['account_id','app_id','identity_id','username','account_type','status','created_at','last_login_at']),
 assignments=tbl(assign,['assignment_id','account_id','entitlement_id','granted_via','granted_at','last_used_at']),
 sod=tbl(sod_rows,['rule_id','name','entitlement_a','entitlement_b','severity','risk','mitigating_control']),
 campaigns=tbl(campaigns,list(campaigns[0].keys())), items=tbl(items,IC),
 decisions=tbl(decisions,['item_id','decision','decided_by','decided_at','comment','delegate_to']),
 remediation=tbl(remed,['ticket_id','item_id','status','opened_at','sla_due','closed_at']))
json.dump(bundle,open(os.path.join(OUT,'bundle.json'),'w'),separators=(',',':'))
from collections import Counter
print('accounts',len(accounts),'assign',len(assign),'orphans',len(orphans),'svc',len(svc_rows))
print('flags',Counter(f for i in items for f in i['flags'].split('|') if f))
print('bands',Counter(i['risk_band'] for i in items))
print('demo reviewer',demo_rev,byid[demo_rev]['full_name'],sum(1 for i in items if i['reviewer_id']==demo_rev))
print('reviewers',len(revs), 'remed',Counter(r['status'] for r in remed))

# =====================================================================================
# Identity hygiene overlay (added in v2). Uses its own random stream so every table above
# stays byte-identical. Writes: hr_feed, account_profile, account_national_ids,
# login_events, hygiene_exceptions (+ data/hygiene_bundle.json).
# =====================================================================================
H = random.Random(20261211 + 77)
def tz_check(d8):  # Israeli ID (Teudat Zehut) check digit
    s = 0
    for i, ch in enumerate(d8):
        v = int(ch) * (1 if i % 2 == 0 else 2); s += v // 10 + v % 10
    return str((10 - s % 10) % 10)
def new_tz(used):
    while True:
        d8 = f"{H.randint(1, 3)}{H.randint(0, 9999999):07d}"; t = d8 + tz_check(d8)
        if t not in used: used.add(t); return t
def bad_tz(t):
    c = int(t[-1]); return t[:-1] + str((c + H.randint(1, 8)) % 10)
tz_used = set(); tz_of = {p['identity_id']: new_tz(tz_used) for p in identities}

# --- HR feed (raw feed from the HR system; one row per person) ---
hr = {}
for p in identities:
    hr[p['identity_id']] = dict(identity_id=p['identity_id'], national_id=tz_of[p['identity_id']], employee_no=p['employee_no'], full_name=p['full_name'],
        department=p['department'], status=p['status'], termination_date=p['termination_date'], previous_department='', transfer_date='',
        manager_id=p['manager_id'], feed_date='2026-12-11')
DEPT_OF_APP = {'GL': 'Finance', 'ERP': 'Finance', 'PAY': 'Payments Operations', 'TRS': 'Treasury', 'HR': 'People & Payroll', 'CRM': 'Sales', 'DB': 'Technology', 'AD': 'Technology', 'ENTRA': 'Technology'}
DEPTS = [d for d, _ in ORG if d != 'Executive Office']
# movers: transferred in the last 6 months, still holding an extra grant made before the transfer
cand = []
for p in identities:
    if p['status'] != 'Active' or p['_lead']: continue
    held_x = [(e, g) for e, (via, g) in grants[p['identity_id']].items() if via in ('request', 'direct') and e not in BIRTH_SET and (NOW - g).days >= 120]
    if held_x: cand.append((p, held_x))
mover_ids = []
for p, held_x in H.sample(cand, 30):
    e, g = H.choice(held_x)
    td = max(g + dt.timedelta(days=25), NOW - dt.timedelta(days=H.randint(20, 170)))
    if td > NOW - dt.timedelta(days=10): td = NOW - dt.timedelta(days=H.randint(10, 40))
    prev = DEPT_OF_APP.get(ENT[e][1], H.choice(DEPTS))
    if prev == p['department']: prev = H.choice([d for d in DEPTS if d != p['department']])
    hr[p['identity_id']].update(previous_department=prev, transfer_date=iso(td)); mover_ids.append(p['identity_id'])
# managers missing in the HR feed
for p in H.sample([x for x in identities if x['manager_id'] and x['status'] == 'Active' and not x['_lead']], 8): hr[p['identity_id']]['manager_id'] = ''
hr_rows = list(hr.values())

# --- account profile + national ids ---
real_names = {p['identity_id']: p['full_name'] for p in identities}
prof = {}; natids = []
PRIV_ENTS = {e[0] for e in ENTS if e[3] == 1 or e[4] == 4}
acc_priv = defaultdict(bool)
for a in assign:
    if a['entitlement_id'] in PRIV_ENTS: acc_priv[a['account_id']] = True
for a in accounts:
    iid = a['identity_id']; typ = a['account_type']; created = D(a['created_at'])
    if iid:
        p = byid[iid]; disp = p['full_name']; emp = p['employee_no']
        pw = NOW - dt.timedelta(days=H.randint(5, 330)) if H.random() > 0.035 else NOW - dt.timedelta(days=H.randint(370, 900))
        mfa = 1 if H.random() > 0.015 else 0
    elif typ == 'Service':
        disp = a['username']; emp = ''; pw = NOW - dt.timedelta(days=H.randint(60, 1400)); mfa = 0
    else:
        disp = a['username']; emp = ''; pw = NOW - dt.timedelta(days=H.randint(200, 1100)); mfa = 0
    pw = max(pw, created)
    prof[a['account_id']] = dict(account_id=a['account_id'], display_name=disp, employee_no=emp, password_last_set=iso(pw), mfa_enrolled=mfa, owner_id='', is_shared=0, interactive_logins_30d=0)
    if iid: natids.append(dict(account_id=a['account_id'], national_id=tz_of[iid], source='HR match', linked_at=a['created_at']))
user_accts = [a for a in accounts if a['identity_id'] and a['status'] == 'Enabled']
# name mismatches and missing employee numbers on person accounts
for a in H.sample(user_accts, 14):
    pr = prof[a['account_id']]; n = pr['display_name']; pr['display_name'] = n[:-1] if H.random() < .5 else n.split(' ')[0] + ' ' + H.choice(LAST)
for a in H.sample(user_accts, 11): prof[a['account_id']]['employee_no'] = ''
# invalid ID checksum on the app side
bad_rows = H.sample([r for r in natids if acc_by_id[r['account_id']]['status'] == 'Enabled'], 12)
for r in bad_rows: r['national_id'] = bad_tz(r['national_id'])
# one account linked to two national IDs
ids_list = list(tz_of.values())
multi = H.sample([a for a in user_accts if a['app_id'] in ('PAY', 'GL', 'ERP', 'TRS', 'CRM', 'DB')], 9)
for a in multi:
    other = H.choice([v for k, v in tz_of.items() if k != a['identity_id']])
    natids.append(dict(account_id=a['account_id'], national_id=other, source=H.choice(['manual link', 'migration merge']), linked_at=iso(NOW - dt.timedelta(days=H.randint(30, 900)))))
# orphan accounts: some carry a valid new ID, some reuse the ID of a real person that already has an account in the same app
orph_acc = [a for a in accounts if not a['identity_id'] and a['account_type'] == 'User']
have_app = defaultdict(list)
for a in user_accts: have_app[a['app_id']].append(a)
dup_n = 0
for a in orph_acc:
    prof[a['account_id']]['is_shared'] = 1 if any(a['username'].startswith(x) for x in ('qa.tester', 'test_', 'trainee', 'ext.audit')) else 0
    if dup_n < 9 and have_app[a['app_id']] and H.random() < 0.45:
        tgt = H.choice(have_app[a['app_id']]); natids.append(dict(account_id=a['account_id'], national_id=tz_of[tgt['identity_id']], source='manual link', linked_at=a['created_at'])); dup_n += 1
    elif H.random() < 0.7: natids.append(dict(account_id=a['account_id'], national_id=new_tz(tz_used), source='app profile', linked_at=a['created_at']))
# shared + service accounts: owners and interactive use
svc_ids = [s[0] for s in svc_rows]
for i, aid in enumerate(svc_ids):
    prof[aid]['owner_id'] = APP_OWNER[acc_by_id[aid]['app_id']]
    prof[aid]['is_shared'] = 0
for aid in H.sample(svc_ids, 3): prof[aid]['owner_id'] = ''
for aid in H.sample([s for s in svc_ids if prof[s]['owner_id']], 3): prof[aid]['interactive_logins_30d'] = H.randint(2, 19)
for a in orph_acc:
    pr = prof[a['account_id']]
    if pr['is_shared']:
        pr['interactive_logins_30d'] = H.randint(0, 40) if a['last_login_at'] and (NOW - D(a['last_login_at'])).days < 60 else 0
        pr['owner_id'] = APP_OWNER[a['app_id']] if H.random() < .5 else ''
# privileged users without MFA, and stale passwords on a few admins
priv_users = [a for a in user_accts if acc_priv[a['account_id']]]
for a in H.sample(priv_users, 14): prof[a['account_id']]['mfa_enrolled'] = 0
for a in H.sample(priv_users, 10): prof[a['account_id']]['password_last_set'] = iso(max(D(a["created_at"]), NOW - dt.timedelta(days=H.randint(380, 700))))

# --- login events ---
CITY = ['IL'] ; FOREIGN = ['RO', 'VN', 'NG', 'BR', 'UA', 'US']
events = []
def add_event(aid, ts, country='IL', interactive=1):
    events.append(dict(event_id=f"EV-{len(events)+1:06d}", account_id=aid, event_at=isots(ts), country=country, interactive=interactive))
def biz_ts(day):
    return dt.datetime(day.year, day.month, day.day, H.randint(7, 18), H.randint(0, 59), H.randint(0, 59))
anom_accts = set(a['account_id'] for a in H.sample([a for a in priv_users if a['last_login_at'] and (NOW - D(a['last_login_at'])).days <= 20], 16))
anom_foreign = set(sorted(anom_accts)[:6])
svc_interactive = {aid for aid in svc_ids if prof[aid]['interactive_logins_30d']}
for a in accounts:
    aid = a['account_id']
    if not a['last_login_at']: continue
    ll = D(a['last_login_at']); created = D(a['created_at'])
    inter = 0 if a['account_type'] == 'Service' and aid not in svc_interactive else 1
    ts = biz_ts(ll)
    if aid in anom_accts:
        ts = dt.datetime(ll.year, ll.month, ll.day, H.choice([1, 2, 3, 23, 23, 4]), H.randint(0, 59), H.randint(0, 59))
        if ts > NOW: ts = ts - dt.timedelta(days=1)
    if ts > NOW: ts = NOW - dt.timedelta(minutes=H.randint(10, 300))
    n_extra = H.choice([0, 0, 1, 1, 2, 3]) if a['account_type'] == 'User' else H.choice([1, 2, 3])
    prior = []
    for k in range(n_extra):
        d = ll - dt.timedelta(days=H.randint(1, 9) * (k + 1))
        if d >= created: prior.append(biz_ts(d))
    for t in sorted(prior): add_event(aid, t, 'IL', inter)
    add_event(aid, ts, H.choice(FOREIGN) if aid in anom_foreign else 'IL', inter)
events.sort(key=lambda e: e['event_at'])
for i, e in enumerate(events): e['event_id'] = f"EV-{i+1:06d}"

# --- seeded exceptions (approved earlier by the access owner) ---
exc = []
def add_exc(code, aid, reason, days_left, who):
    exp = NOW + dt.timedelta(days=days_left)
    exc.append(dict(finding_key=f"{code}|{aid}|", code=code, account_id=aid, reason=reason, approved_by=who, approved_at=iso(NOW - dt.timedelta(days=H.randint(40, 200))), expires_at=iso(exp)))
svc_owned_int = [a for a in svc_ids if prof[a]['interactive_logins_30d']]
svc_noown = [a for a in svc_ids if not prof[a]['owner_id']]
if svc_owned_int: add_exc('HYG-08', svc_owned_int[0], 'Vendor support logs in during the migration window; ticket CHG-4471', 41, APP_OWNER[acc_by_id[svc_owned_int[0]]['app_id']])
if svc_noown: add_exc('HYG-08', svc_noown[0], 'Owner transfer in progress after team reorganisation', -12, APP_OWNER[acc_by_id[svc_noown[0]]['app_id']])
nm = [a['account_id'] for a in priv_users if not prof[a['account_id']]['mfa_enrolled']]
if len(nm) > 1:
    add_exc('HYG-11', nm[0], 'Break-glass admin, hardware token pending delivery', 27, APP_OWNER["AD"])
    add_exc('HYG-11', nm[1], 'Awaiting MFA rollout wave 3', -5, APP_OWNER['AD'])
old_pw = [aid for aid in svc_ids if prof[aid]['owner_id'] and (NOW - D(prof[aid]['password_last_set'])).days >= 365]
for aid in old_pw[:2]: add_exc('HYG-10', aid, 'Rotation blocked by legacy batch dependency; replacement scheduled Q1', 63, acc_by_id[aid] and APP_OWNER[acc_by_id[aid]['app_id']])

wcsv('hr_feed.csv', hr_rows, ['identity_id', 'national_id', 'employee_no', 'full_name', 'department', 'status', 'termination_date', 'previous_department', 'transfer_date', 'manager_id', 'feed_date'])
PRC = ['account_id', 'display_name', 'employee_no', 'password_last_set', 'mfa_enrolled', 'owner_id', 'is_shared', 'interactive_logins_30d']
wcsv('account_profile.csv', list(prof.values()), PRC)
NIC = ['account_id', 'national_id', 'source', 'linked_at']; wcsv('account_national_ids.csv', natids, NIC)
EVC = ['event_id', 'account_id', 'event_at', 'country', 'interactive']; wcsv('login_events.csv', events, EVC)
EXC = ['finding_key', 'code', 'account_id', 'reason', 'approved_by', 'approved_at', 'expires_at']; wcsv('hygiene_exceptions.csv', exc, EXC)
hb = dict(hr_feed=tbl(hr_rows, ['identity_id', 'national_id', 'employee_no', 'full_name', 'department', 'status', 'termination_date', 'previous_department', 'transfer_date', 'manager_id', 'feed_date']),
          account_profile=tbl(list(prof.values()), PRC), account_national_ids=tbl(natids, NIC), login_events=tbl(events, EVC), hygiene_exceptions=tbl(exc, EXC),
          roles=tbl(role_rows, ['role_id', 'name', 'team']), role_entitlements=tbl([dict(role_id=ROLE_NAMES[k], entitlement_id=e) for k, v in ROLES.items() for e in v], ['role_id', 'entitlement_id']))
json.dump(hb, open(os.path.join(OUT, 'hygiene_bundle.json'), 'w'), separators=(',', ':'))
print('hygiene: hr', len(hr_rows), 'profiles', len(prof), 'natids', len(natids), 'events', len(events), 'exceptions', len(exc), 'movers', len(mover_ids), 'bad_ids', len(bad_rows), 'multi', len(multi), 'dups', dup_n, 'anom', len(anom_accts))
