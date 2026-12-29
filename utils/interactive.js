const fs = require('fs');
const path = require('path');
const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = require('@whiskeysockets/baileys');
const { enviarGifOuImagem } = require('./gifHelper');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

/**
 * Normaliza imagem custom para JPEG padrão compatível 100% com WhatsApp (evita "Não foi possível abrir a imagem")!
 */
async function garantirJpegCompat(imgPath) {
  if (!imgPath || !fs.existsSync(imgPath)) return null;
  if (/\.jpe?g$/i.test(imgPath) && fs.statSync(imgPath).size < 1500000) return imgPath;
  const outJpg = imgPath.replace(/\.(png|webp|jpeg|jpg)$/i, '_compat.jpg');
  if (fs.existsSync(outJpg) && fs.statSync(outJpg).size > 500) return outJpg;
  if (comandoExiste('ffmpeg')) {
    try {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-i', imgPath,
        '-vframes', '1', '-vf', 'scale=min(1080\\,iw):-2',
        '-q:v', '3', '-pix_fmt', 'yuvj420p',
        outJpg
      ], 15000);
      if (fs.existsSync(outJpg) && fs.statSync(outJpg).size > 500) return outJpg;
    } catch {}
  }
  return imgPath;
}

/**
 * Envia mensagem interativa REAL com botoes clicaveis (Lista single_select, Quick Reply, URL)
 * CORRIGIDO v28: separa corretamente .jpg/.png/.webp (imageMessage) de .gif/.mp4 (videoMessage)!
 */
async function enviarInterativo(sock, from, msg, { mediaPath = null, tituloHeader = '', bodyText, footerText = '© ViperBot · ∞', buttons = [] }) {
  try {
    let headerObj = {
      title: tituloHeader || '',
      hasMediaAttachment: false
    };

    if (mediaPath && fs.existsSync(mediaPath)) {
      const ext = path.extname(mediaPath).toLowerCase();
      const ehGif = ext === '.gif';
      const ehVideo = ext === '.mp4' || ext === '.mov' || ext === '.mkv';
      const ehImagem = ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp';

      try {
        if (ehGif || ehVideo) {
          let videoPathFinal = mediaPath;
          if (ehGif) {
            const mp4Path = mediaPath.replace(/\.gif$/i, '_v28.mp4');
            if (!fs.existsSync(mp4Path) && comandoExiste('ffmpeg')) {
              try {
                await rodarBinarioSeguro('ffmpeg', [
                  '-nostdin', '-y', '-i', mediaPath, '-an', '-movflags', '+faststart',
                  '-pix_fmt', 'yuv420p', '-profile:v', 'baseline', '-level', '3.0',
                  '-vf', 'fps=18,scale=min(540\\,iw):-2:flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2',
                  '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', mp4Path
                ], 30000);
              } catch {}
            }
            if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1500) {
              videoPathFinal = mp4Path;
            }
          }
          if (videoPathFinal.endsWith('.mp4') && fs.existsSync(videoPathFinal)) {
            const uploaded = await prepareWAMessageMedia(
              { video: fs.readFileSync(videoPathFinal), gifPlayback: true, mimetype: 'video/mp4' },
              { upload: sock.waUploadToServer }
            );
            if (uploaded?.videoMessage) {
              uploaded.videoMessage.gifPlayback = true;
              headerObj = {
                title: tituloHeader || '',
                hasMediaAttachment: true,
                videoMessage: uploaded.videoMessage
              };
            }
          }
        } else if (ehImagem) {
          const jpgPronto = await garantirJpegCompat(mediaPath);
          const uploaded = await prepareWAMessageMedia(
            { image: fs.readFileSync(jpgPronto), mimetype: 'image/jpeg' },
            { upload: sock.waUploadToServer }
          );
          if (uploaded?.imageMessage) {
            headerObj = {
              title: tituloHeader || '',
              hasMediaAttachment: true,
              imageMessage: uploaded.imageMessage
            };
          }
        }
      } catch (mediaErr) {
        console.log('[INTERATIVO MEDIA AVISO]', mediaErr.message);
      }
    }

    const interactiveMessage = proto.Message.InteractiveMessage.create({
      header: proto.Message.InteractiveMessage.Header.create(headerObj),
      body: proto.Message.InteractiveMessage.Body.create({ text: bodyText }),
      footer: proto.Message.InteractiveMessage.Footer.create({ text: footerText }),
      nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
        buttons
      })
    });

    const content = {
      viewOnceMessage: {
        message: {
          messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2
          },
          interactiveMessage
        }
      }
    };

    const waMsg = generateWAMessageFromContent(from, content, {
      quoted: msg,
      userJid: sock.user?.id
    });

    const comTimeoutInt = (p, ms = 12000) => Promise.race([
      p,
      new Promise((_, rej) => setTimeout(() => rej(new Error('interactive_timeout')), ms))
    ]);
    try {
      await comTimeoutInt(sock.relayMessage(from, waMsg.message, {
        messageId: waMsg.key.id,
        additionalNodes: [
          {
            tag: 'biz',
            attrs: {},
            content: [
              {
                tag: 'interactive',
                attrs: { type: 'native_flow', v: '1' },
                content: [
                  {
                    tag: 'native_flow',
                    attrs: { name: 'mixed', v: '9' }
                  }
                ]
              }
            ]
          }
        ]
      }), 11000);
      return true;
    } catch {
      await comTimeoutInt(sock.relayMessage(from, waMsg.message, { messageId: waMsg.key.id }), 9000);
      return true;
    }
  } catch (err) {
    console.log('[FALLBACK INTERATIVO]', err.message);
    if (mediaPath && fs.existsSync(mediaPath)) {
      await enviarGifOuImagem(sock, from, msg, mediaPath, `${bodyText}\n\n${footerText}`);
    } else {
      await sock.sendMessage(from, { text: `${bodyText}\n\n${footerText}` }, { quoted: msg });
    }
    return false;
  }
}

function botaoLista(tituloBotao, secoes) {
  return {
    name: 'single_select',
    buttonParamsJson: JSON.stringify({
      title: tituloBotao,
      sections: secoes
    })
  };
}

function botaoRapido(textoVisivel, comandoId) {
  return {
    name: 'quick_reply',
    buttonParamsJson: JSON.stringify({
      display_text: textoVisivel,
      id: comandoId
    })
  };
}

function botaoUrl(textoVisivel, url) {
  return {
    name: 'cta_url',
    buttonParamsJson: JSON.stringify({
      display_text: textoVisivel,
      url,
      merchant_url: url,
      webview_presentation: 'full',
      webview_interaction: true
    })
  };
}

function botaoWebView(textoVisivel, url) {
  return {
    name: 'cta_url',
    buttonParamsJson: JSON.stringify({
      display_text: textoVisivel,
      url,
      merchant_url: url,
      webview_presentation: 'full',
      webview_interaction: true
    })
  };
}

module.exports = { enviarInterativo, botaoLista, botaoRapido, botaoUrl, botaoWebView, garantirJpegCompat };
