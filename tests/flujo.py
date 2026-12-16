"""Prueba local aislada. Intercepta todas las llamadas a la API, sin escribir en Render."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
events=json.loads(Path(__file__).with_name("cartelera.json").read_text())["data"]
for ev in events:ev['date']="2028"+ev["date"][4:]
promo=[dict(id=1,name="Preventa",code="SONORA20",discountPercent=20,validFrom="2025-01-01",validTo="2029-12-31",active=True)]
tickets=[]
user=dict(name="Andrea Prueba",email="andrea@example.com")
concert=next(e for e in events if e['id']==1)
def api(route):
 r=route.request
 path=urlsplit(r.url).path[4:]
 method=r.method
 body=r.post_data_json if r.post_data else {}
 def reply(data,status=200):
  route.fulfill(status=status,json={'data':data} if status<400 else {'error':data})
 if method=='OPTIONS':return route.fulfill(status=204)
 if path=='/auth/signin':return reply(dict(user=user,token='cliente'))
 if path=='/auth/register':return reply(dict(user=user),201)
 if path=='/auth/login':return reply(dict(user={'username':'prueba'},token='admin'))
 if path in ('/orders','/me/tickets'):
  assert r.headers.get('authorization')=='Bearer cliente'
  if path=='/me/tickets':return reply(tickets)
  assert body==dict(eventId=1,items=[dict(ticketTypeId=1,quantity=2)],promoCode="SONORA20")
  for n in range(2):
   tickets.append(dict(code='T-PRUEBA0000000'+str(n),event=concert,status='issued',ticketType='General',orderReference='SP-00001234',holderName=user['name']))
  return reply(dict(tickets=tickets,reference='SP-00001234',total=40000,discount=10000),201)
 if path=='/dashboard':
  return reply(dict(totals={'events':len(events)},eventsByStatus={'published':3,'cancelled':1,'soldout':1},upcomingEvents=[concert]))
 if path=='/tickets/validate':
  assert r.headers.get('authorization')=='Bearer admin'
  t=next((t for t in tickets if t['code']==body['code']),None)
  if not t:return reply({},404)
  if t['status']=='used':return reply({},409)
  t['status']='used'
  return reply(dict(result='valid',ticket=t,event=concert))
 rows=promo if path.startswith('/promotions') else events
 assert path.startswith(('/events','/promotions'))
 if method!='GET':
  assert r.headers.get('authorization')=='Bearer admin'
  if method!='DELETE' and rows is promo:assert body['validFrom'] and body['validTo'] and body['code']
  if method=='POST':
   if rows is events:assert body['ticketTypes'][0]['capacity']==80
   rows.insert(0,dict(body,id=77));return reply(rows[0],201)
 if path.count('/')==1:return reply(rows)
 row=next(e for e in rows if e['id']==int(path.split('/')[-1]))
 if method=='PATCH':row.update(body)
 if method=='DELETE':rows.remove(row);return route.fulfill(status=204)
 return reply(row)
w=sync_playwright().start()
b=w.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--no-sandbox"] if os.getenv("CHROMIUM") else [])
url=os.getenv("BASE_URL","http://127.0.0.1:3000")
def new():
 p=b.new_page(viewport={'width':1440,'height':900})
 p.set_default_timeout(5500)
 p.route('**/api/**',api)
 p.route('https://images.example.com/**',lambda r:r.abort())
 return p
p=new()
def click(sel):p.locator(sel).first.click();p.wait_for_timeout(160)
def fill(**values):
 for k,v in values.items():p.fill('[name="'+k+'"]',v)
def check(t):p.get_by_text(t,exact=False).first.wait_for()
def shot(label):
 p.wait_for_timeout(160)
 print(label,flush=True)
 if os.getenv("CAPTURAS"):
  folder=Path(os.environ['CAPTURAS']);folder.mkdir(exist_ok=True)
  p.screenshot(path=str(folder/(str(len(list(folder.glob('*.png')))).zfill(2)+'.png')))
  with (folder/'texto').open('a') as f:f.write(label+'\n')
p.goto(url);check("Festival Sonora Aurora")
shot("F1   Inicio y eventos destacados")
click('.theme');p.reload();check("Festival Sonora Aurora")
assert p.evaluate('document.documentElement.dataset.theme')=='dark'
shot("El modo oscuro se conserva al recargar")
click('a[href="/eventos"]');check('Festival Sonora Aurora');shot("F2   Cartelera y disponibilidad")
p.fill('input[type=search]','Aurora');shot('F2   Búsqueda por nombre')
click('a[href="/eventos/1"]');check('Comprar entradas')
p.evaluate('window.scrollBy(0,220)');shot('F3   Detalle, precios y cupos por tipo de entrada')
click('a[href$="/comprar"]');click('button:text-is("Crear una cuenta")')
fill(name=user['name'],email=user['email'],password='Ejemplo2026')
shot('Cuenta del comprador con datos ficticios')
click('button:text-is("Crear cuenta")');check("Elige tus entradas")
click('button:text-is("Revisar resumen")');check('Elige un tipo');shot('F4   El formulario exige seleccionar una entrada')
p.select_option('select',index=1);p.fill('input[type=number]','2')
p.fill('input[maxlength="30"]','SONORA20');shot('F4   Dos entradas generales y código de promoción')
click('button:text-is("Revisar resumen")');check('40.000');shot('F4   Revisión del descuento antes de confirmar')
click('button:text-is("Modificar")');click('button:text-is("Revisar resumen")')
click('button:text-is("Confirmar compra simulada")')
p.wait_for_selector('.qr-image[src]');assert p.locator('.qr-image[src]').count()==2
img=p.locator('.qr-image').first.get_attribute('src')
p.evaluate('window.scrollBy(0,280)');shot('F5   Confirmación, referencia y dos QR distintos')
click('a[href="/cuenta"]');check("Emitida");shot('Mis entradas permite recuperar los códigos')
client=p
p=new();p.goto(url+'/admin');fill(username='prueba',password='Ejemplo2026')
click('button:text-is("Ingresar")');check('Accesos rápidos');shot('F6   Panel de administración con sesión independiente')
click('aside a[href="/admin/eventos"]');check("Festival Sonora Aurora");shot('F7   Gestión de eventos')
for kind in ['eventos','promociones']:
 event=kind=='eventos'
 if not event:click('aside a[href="/admin/promociones"]')
 title='Prueba Sonora' if event else 'Descuento especial'
 click('a[href$="/'+kind+'/nuevo"]')
 fill(name=title)
 if event:fill(date='2028-01-12',venue='Teatro Municipal',city='Antofagasta',capacity='80',price='22000')
 else:fill(code='NORTE_10',discount='10',startDate='2026-12-01',endDate='2028-01-15')
 shot('F8   Creación de evento con precio y capacidad' if event else 'F11   Nueva promoción con vigencia y descuento')
 click('form button.primary');check(title)
 click('[aria-label="Editar '+title+'"]');p.wait_for_selector('input[name=name]')
 fill(name=title+' UCN');shot('F9   Edición de datos precargados' if event else 'F11   Edición de la promoción')
 click('form button.primary');check(title+' UCN')
 delete='[aria-label="Eliminar '+title+' UCN"]'
 click(delete);click('dialog button.secondary');click(delete)
 shot('F10   La eliminación requiere confirmación' if event else 'F11   Confirmación antes de eliminar')
 click('dialog button.danger');p.wait_for_selector(delete,state='detached')
 shot('F10   Lista de eventos actualizada' if event else 'F11   Promociones vigentes después del cambio')
click('aside a[href="/admin/escaner"]');check('Iniciar escáner')
shot('Optativa A   Control de acceso por QR')
p.evaluate("""async url=>{const i=new Image();i.src=url;await i.decode(); const c=document.createElement('canvas');c.width=c.height=400;let ctx=c.getContext('2d');setInterval(()=>{ctx.fillStyle='white';ctx.fillRect(0,0,400,400);ctx.drawImage(i,60,60)},70);navigator.mediaDevices.getUserMedia=async()=>c.captureStream(15)}""",img)
click('button:has-text("Iniciar escáner")');check('Entrada válida');check('Andrea Prueba')
p.locator('.scan-result').scroll_into_view_if_needed()
shot('QR válido   La cámara virtual lee el código del comprador')
click('button:text-is("Detener")')
for code,msg in [(tickets[0]['code'],'Entrada ya utilizada'),('NOEXISTE','Entrada inválida')]:
 click('aside a[href="/admin/eventos"]');click('aside a[href="/admin/escaner"]')
 click('summary');p.fill('#manual-code',code);click('button:text-is("Validar")');check(msg)
 p.locator('.scan-result').scroll_into_view_if_needed()
 shot('QR   '+msg)
p=client;click('button:text-is("Actualizar")');check("Utilizada");shot('La cuenta del comprador refleja el uso de la entrada')
for width in (390,320):
 p.set_viewport_size(dict(width=width,height=844))
 for path in ['/','/eventos','/eventos/1','/eventos/1/comprar','/cuenta']:
  p.goto(url+path);p.wait_for_timeout(400)
  assert p.evaluate('document.documentElement.scrollWidth')<=width,(width,path)
print("OK")
b.close();w.stop()
