require("dotenv").config();

const ffmpeg = require("ffmpeg-static");
process.env.FFMPEG_PATH = ffmpeg;

const {
  Client,
  GatewayIntentBits,
  Events
} = require("discord.js");

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  getVoiceConnection
} = require("@discordjs/voice");

const axios = require("axios");
const fs = require("fs");

console.log("Bot起動準備");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

let connection;
const player = createAudioPlayer();


// =======================
// 🔥 読み上げキュー（被り防止）
// =======================

const queue = [];
let playing = false;

async function playQueue() {
  if (playing) return;
  if (queue.length === 0) return;

  playing = true;

  const text = queue.shift();

  try {
    console.log("読み上げ:", text);

    // VOICEVOX
    const query = await axios.post(
      "http://127.0.0.1:50021/audio_query",
      null,
      { params: { text, speaker: 3 } } // ← ずんだもん
    );

    const voice = await axios.post(
      "http://127.0.0.1:50021/synthesis",
      query.data,
      {
        params: { speaker: 3 },
        responseType: "arraybuffer"
      }
    );

    fs.writeFileSync("voice.wav", Buffer.from(voice.data));

    const resource = createAudioResource("voice.wav", {
  inlineVolume: true
});
    player.play(resource);
    connection.subscribe(player);

  } catch (err) {
    console.log("読み上げ失敗", err);
    playing = false;
    playQueue();
  }
}

player.on(AudioPlayerStatus.Idle, () => {
  playing = false;
  playQueue();
});

function speak(text) {
  if (!connection) return;
  queue.push(text);
  playQueue();
}


// =======================
// Botログイン
// =======================

client.once("ready", () => {
  console.log("ログイン成功！");
});


// =======================
// /join
// =======================

client.on(Events.InteractionCreate, async interaction => {

  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "join") {

    const vc = interaction.member.voice.channel;

    if (!vc)
      return interaction.reply({
        content: "先にVC入るのだ",
        ephemeral: true
      });

    connection = joinVoiceChannel({
      channelId: vc.id,
      guildId: vc.guild.id,
      adapterCreator: vc.guild.voiceAdapterCreator
    });

    interaction.reply("参加したのだ！");
  }

  if (interaction.commandName === "leave") {

    const conn = getVoiceConnection(interaction.guild.id);
    if (conn) {
      conn.destroy();
      connection = null;
      interaction.reply("帰るのだ！");
    }
  }
});


// =======================
// メッセージ読み上げ
// =======================

client.on(Events.MessageCreate, msg => {

  if (!connection) return;
  if (msg.author.bot) return;

  // URL無視
  if (/https?:\/\//.test(msg.content)) return;

  // バイバイ退出
  if (msg.content.includes("バイバイ")) {
    speak("ばいばいなのだ");
    setTimeout(() => {
      connection.destroy();
      connection = null;
    }, 3000);
    return;
  }

  speak(msg.content);
});


// =======================
// 入退室通知 + 自動退出
// =======================

client.on(Events.VoiceStateUpdate, (oldState, newState) => {

  if (!connection) return;

  const channelId = connection.joinConfig.channelId;

  if (newState.member.user.bot) return;

  // 入室
  if (
    oldState.channelId !== channelId &&
    newState.channelId === channelId
  ) {
    speak(`${newState.member.displayName}さん来たのだ`);
  }

  // 退出
  if (
    oldState.channelId === channelId &&
    newState.channelId !== channelId
  ) {
    speak(`${oldState.member.displayName}さん帰ったのだ`);
  }

  const channel =
    newState.guild.channels.cache.get(channelId);

  if (!channel) return;

  const humans =
    channel.members.filter(m => !m.user.bot).size;

  if (humans === 0) {
    speak("誰もいなくなったのだ");

    setTimeout(() => {
      connection.destroy();
      connection = null;
      console.log("自動退出");
    }, 3000);
  }
});


// =======================

client.login(process.env.TOKEN);