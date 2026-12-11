import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, StatusBar, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as N from 'expo-notifications';

const K = 'kharcha-v1';
const C = { bg: '#F2EEFF', ink: '#2B1B4E', gold: '#FFB703', coral: '#F25C54', mint: '#06A77D', card: '#FFFFFF', soft: '#7A6E8F', line: '#E3DCF5' };
const QUICK = [['☕', 'Chai'], ['🍛', 'Khana'], ['⛽', 'Petrol'], ['📱', 'Recharge'], ['🚌', 'Kiraya'], ['🛒', 'Sabzi']];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (k, n) => { const [y, m, d] = k.split('-').map(Number); return key(new Date(y, m - 1, d + n)); };
const nice = k => { const [, m, d] = k.split('-'); return `${+d} ${MON[m - 1]}`; };
const rs = v => '₹' + Math.round(v).toLocaleString('en-IN');
const total = day => (day?.items || []).reduce((s, x) => s + x.a, 0);
const done = day => !!(day && (day.items?.length || day.none));

N.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

// Pehla adhoora din (shuru ki entry se kal tak)
function pendingDay(data, today) {
  const ks = Object.keys(data).sort();
  if (!ks.length) return null;
  for (let k = ks[0]; k < today; k = addDays(k, 1)) if (!done(data[k])) return k;
  return null;
}

async function schedule(data, today) {
  try {
    await N.cancelAllScheduledNotificationsAsync();
    const T = N.SchedulableTriggerInputTypes, now = new Date();
    if (done(data[today])) {
      const m = new Date(); m.setDate(m.getDate() + 1); m.setHours(9, 0, 0, 0);
      const body = data[today].none ? 'Kal aapne kuch kharch nahi kiya 👏' : `Kal aapne ${rs(total(data[today]))} kharch kiya`;
      await N.scheduleNotificationAsync({ content: { title: 'Kal ka hisaab 📊', body }, trigger: { type: T.DATE, date: m } });
    }
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() + i); d.setHours(20, 0, 0, 0);
      if (d <= now || (i === 0 && done(data[today]))) continue;
      await N.scheduleNotificationAsync({ content: { title: 'Kharcha likha? ✍️', body: 'Aaj ka kharcha abhi add nahi kiya hai' }, trigger: { type: T.DATE, date: d } });
    }
  } catch (e) {}
}

export default function App() {
  const [data, setData] = useState({});
  const [today, setToday] = useState(key(new Date()));
  const [tab, setTab] = useState('aaj');
  const [n, setN] = useState(''), [a, setA] = useState(''), [r, setR] = useState(''), [noneR, setNoneR] = useState('');
  const [month, setMonth] = useState(key(new Date()).slice(0, 7));

  useEffect(() => {
    (async () => {
      let d = {};
      try { d = JSON.parse(await AsyncStorage.getItem(K)) || {}; setData(d); } catch (e) {}
      try {
        await N.setNotificationChannelAsync('default', { name: 'Reminder', importance: N.AndroidImportance.HIGH });
        await N.requestPermissionsAsync();
      } catch (e) {}
      schedule(d, key(new Date()));
    })();
    const t = setInterval(() => setToday(key(new Date())), 30000);
    return () => clearInterval(t);
  }, []);

  const save = d => { setData(d); AsyncStorage.setItem(K, JSON.stringify(d)).catch(() => {}); schedule(d, today); };
  const pend = pendingDay(data, today);
  const target = pend || today;
  const day = data[target];
  const yk = addDays(today, -1);

  const add = () => {
    const amt = parseFloat(a);
    if (!n.trim() || !(amt > 0)) return Alert.alert('Thoda aur batao', 'Kharche ka naam aur rupaye dono daalo');
    const items = [...(day?.items || []), { n: n.trim(), a: amt, r: r.trim() }];
    save({ ...data, [target]: { items } });
    setN(''); setA(''); setR('');
  };
  const markNone = () => {
    if (!noneR.trim()) return Alert.alert('Remark likho', 'Batao us din kharcha kyun nahi hua');
    save({ ...data, [target]: { items: [], none: noneR.trim() } }); setNoneR('');
  };
  const del = i => { const items = [...day.items]; items.splice(i, 1); save({ ...data, [target]: { items } }); };

  // Report
  const [Y, M] = month.split('-').map(Number);
  const nDays = new Date(Y, M, 0).getDate();
  const vals = [...Array(nDays)].map((_, i) => total(data[`${month}-${pad(i + 1)}`]));
  const mTot = vals.reduce((s, v) => s + v, 0), max = Math.max(...vals, 1);
  const used = vals.filter(v => v > 0).length;
  const shiftM = s => { const d = new Date(Y, M - 1 + s, 1); setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); };

  return (
    <View style={s.app}>
      <StatusBar barStyle="light-content" backgroundColor={C.ink} />
      <View style={s.head}>
        <Text style={s.hi}>Namaste 👋  {nice(today)}</Text>
        <Text style={s.lbl}>{pend ? `${nice(pend)} ka kharcha` : 'Aaj ka kharcha'}</Text>
        <Text style={s.big}>{rs(total(day))}</Text>
        {!pend && done(data[yk]) && (
          <View style={s.pill}><Text style={s.pillT}>Kal: {data[yk].none ? 'kuch kharch nahi 👏' : rs(total(data[yk]))}</Text></View>
        )}
      </View>

      <View style={s.tabs}>
        {[['aaj', '✍️ Likho'], ['report', '📊 Report']].map(([k, t]) => (
          <TouchableOpacity key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
            <Text style={[s.tabT, tab === k && { color: '#fff' }]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {tab === 'aaj' ? (
          <>
            {pend && (
              <View style={[s.card, { borderColor: C.coral, borderWidth: 2 }]}>
                <Text style={[s.h, { color: C.coral }]}>🔒 Pehle {nice(pend)} ka hisaab poora karo</Text>
                <Text style={s.soft}>Tab aaj ka kharcha khulega. Us din ka kharcha neeche add karo, ya kuch kharch nahi hua to remark likho.</Text>
                <TextInput style={s.in} placeholder="Remark: kyun kharcha nahi hua?" value={noneR} onChangeText={setNoneR} placeholderTextColor={C.soft} />
                <TouchableOpacity style={[s.btn, { backgroundColor: C.coral }]} onPress={markNone}><Text style={s.btnT}>Us din kuch kharch nahi kiya</Text></TouchableOpacity>
              </View>
            )}
            <View style={s.card}>
              <View style={s.chips}>
                {QUICK.map(([e, t]) => (
                  <TouchableOpacity key={t} style={[s.chip, n === t && { backgroundColor: C.gold }]} onPress={() => setN(t)}>
                    <Text style={s.chipT}>{e} {t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput style={[s.in, { flex: 2 }]} placeholder="Kharcha kis par?" value={n} onChangeText={setN} placeholderTextColor={C.soft} />
                <TextInput style={[s.in, { flex: 1 }]} placeholder="₹" keyboardType="numeric" value={a} onChangeText={setA} placeholderTextColor={C.soft} />
              </View>
              <TextInput style={s.in} placeholder="Remark (optional)" value={r} onChangeText={setR} placeholderTextColor={C.soft} />
              <TouchableOpacity style={s.btn} onPress={add}><Text style={s.btnT}>+ Add karo</Text></TouchableOpacity>
            </View>
            <View style={s.card}>
              {day?.none ? <Text style={s.soft}>Kuch kharch nahi hua: {day.none}</Text>
                : !day?.items?.length ? <Text style={s.soft}>Abhi koi entry nahi. Upar se pehla kharcha add karo.</Text>
                : day.items.map((x, i) => (
                  <View key={i} style={s.row}>
                    <View style={{ flex: 1 }}><Text style={s.item}>{x.n}</Text>{!!x.r && <Text style={s.soft}>{x.r}</Text>}</View>
                    <Text style={s.amt}>{rs(x.a)}</Text>
                    <TouchableOpacity onPress={() => del(i)}><Text style={{ color: C.coral, fontSize: 18, paddingLeft: 12 }}>✕</Text></TouchableOpacity>
                  </View>
                ))}
            </View>
          </>
        ) : (
          <>
            <View style={[s.card, s.mrow]}>
              <TouchableOpacity onPress={() => shiftM(-1)}><Text style={s.arrow}>‹</Text></TouchableOpacity>
              <View style={{ alignItems: 'center' }}><Text style={s.soft}>{MON[M - 1]} {Y}</Text><Text style={[s.big, { color: C.ink }]}>{rs(mTot)}</Text></View>
              <TouchableOpacity onPress={() => shiftM(1)}><Text style={s.arrow}>›</Text></TouchableOpacity>
            </View>
            <View style={s.card}>
              <Text style={s.h}>Roz ka kharcha</Text>
              <View style={s.chart}>
                {vals.map((v, i) => (
                  <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
                    <View style={{ width: '70%', height: Math.max((v / max) * 120, v ? 3 : 0), borderRadius: 3, backgroundColor: `${month}-${pad(i + 1)}` === today ? C.coral : C.gold }} />
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {[1, 10, 20, nDays].map(d => <Text key={d} style={s.soft}>{d}</Text>)}
              </View>
              {used > 0 && <Text style={[s.soft, { marginTop: 8 }]}>{used} din kharcha • Roz ka average {rs(mTot / used)} • Sabse zyada {vals.indexOf(Math.max(...vals)) + 1} tarikh ({rs(Math.max(...vals))})</Text>}
            </View>
            <View style={s.card}>
              {vals.map((v, i) => { const k = `${month}-${pad(i + 1)}`; return done(data[k]) ? (
                <View key={k} style={s.row}><Text style={[s.item, { flex: 1 }]}>{nice(k)}</Text><Text style={s.amt}>{data[k].none ? 'Kuch nahi' : rs(v)}</Text></View>
              ) : null; })}
              {!used && <Text style={s.soft}>Is mahine ka koi data nahi.</Text>}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: C.bg },
  head: { backgroundColor: C.ink, paddingTop: 48, paddingHorizontal: 20, paddingBottom: 28, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  hi: { color: '#CFC6EA', fontSize: 15 },
  lbl: { color: C.gold, marginTop: 14, fontSize: 15, fontWeight: '600' },
  big: { color: '#fff', fontSize: 46, fontWeight: '800' },
  pill: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,183,3,0.18)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginTop: 6 },
  pillT: { color: C.gold, fontWeight: '600' },
  tabs: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: -20 },
  tab: { flex: 1, backgroundColor: C.card, borderRadius: 16, paddingVertical: 12, alignItems: 'center', elevation: 3 },
  tabOn: { backgroundColor: C.coral },
  tabT: { fontWeight: '700', color: C.ink },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: C.line },
  h: { fontSize: 17, fontWeight: '700', color: C.ink, marginBottom: 6 },
  soft: { color: C.soft, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { backgroundColor: C.bg, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  chipT: { color: C.ink, fontWeight: '600' },
  in: { backgroundColor: C.bg, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink, marginTop: 8 },
  btn: { backgroundColor: C.ink, borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 12 },
  btnT: { color: '#fff', fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  item: { fontSize: 16, color: C.ink, fontWeight: '600' },
  amt: { fontSize: 16, color: C.mint, fontWeight: '800' },
  mrow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  arrow: { fontSize: 34, color: C.ink, paddingHorizontal: 12 },
  chart: { flexDirection: 'row', height: 130, alignItems: 'flex-end', marginVertical: 8 },
});
