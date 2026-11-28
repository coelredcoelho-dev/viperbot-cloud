const fs = require('fs');
const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = require('@whiskeysockets/baileys');
const { enviarGifOuImagem } = require('./gifHelper');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

/**
 * Envia mensagem interativa REAL com botoes clicaveis (Lista single_select, Quick Reply, URL)
 * com cabecalho opcional de video/GIF do Luka (menu.mp4) ou imagem!
 */
async function enviarInterativo(sock, from, msg, { mediaPath = null, tituloHeader = '', bodyText, footerText = '© ViperBot · Tempo Ressonado', buttons = [] }) {
  try {
    let headerObj = {
      title: tituloHeader || '',
      hasMediaAttachment: false
    };

    if (mediaPath) {
      const mp4Path = mediaPath.replace(/\.gif$/i, '.mp4');
      if (mediaPath.toLowerCase().endsWith('.gif') && fs.existsSync(mediaPath) && !fs.existsSync(mp4Path) && comandoExiste('ffmpeg')) {
        try {
          await rodarBinarioSeguro('ffmpeg', [
            '-nostdin', '-y', '-i', mediaPath, '-an', '-movflags', '+faststart', '-pix_fmt', 'yuv420p',
            '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', mp4Path
          ], 25000);
        } catch {}
      }
      try {
        if (fs.existsSync(mp4Path)) {
          const uploaded = await prepareWAMessageMedia(
            { video: fs.readFileSync(mp4Path), gifPlayback: true },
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
        } else if (fs.existsSync(mediaPath)) {
          const uploaded = await prepareWAMessageMedia(
            { image: fs.readFileSync(mediaPath) },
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

    try {
      await sock.relayMessage(from, waMsg.message, {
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
      });
      return true;
    } catch {
      await sock.relayMessage(from, waMsg.message, { messageId: waMsg.key.id });
      return true;
    }
  } catch (err) {
    console.log('[FALLBACK INTERATIVO]', err.message);
    if (mediaPath) {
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
      merchant_url: url
    })
  };
}

module.exports = { enviarInterativo, botaoLista, botaoRapido, botaoUrl };
