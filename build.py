from pathlib import Path
from base64 import b64encode
def data(f,t):return 'data:'+t+';base64,'+b64encode(Path(f).read_bytes()).decode()
css=Path('ui.css').read_text().replace('cover.jpg',data('cover.jpg','image/jpeg')).replace('race.ttf',data('race.ttf','font/ttf'))
s=Path('index.html').read_text().replace('<link rel="stylesheet" href="ui.css">','<style>'+css+'</style>')
js='\n'.join(Path(f+'.js').read_text() for f in ['base','car','city','music','play'] if Path(f+'.js').exists())
Path('game.js').write_text(js)
for f in ['three.min.js','game.js']:s=s.replace('<script src="'+f+'"></script>','<script>'+Path(f).read_text()+'</script>')
Path('PinkDrift.html').write_text(s+'\n<!--'+Path('three.txt').read_text()+Path('orbitron.txt').read_text()+'-->')
