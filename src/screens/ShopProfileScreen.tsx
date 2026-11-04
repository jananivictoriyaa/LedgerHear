import React, {useState} from 'react';
import {Alert, Image, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import {Btn, S, Screen} from '../components/ui';
import {colors} from '../theme/colors';
import {useAuth, type Shop} from '../state/auth';
import {useLang} from '../state/lang';

type FieldKind = 'text' | 'phone' | 'days' | 'upi';

function EditableProfileField({
  title,
  value,
  displayValue,
  kind,
  onSave,
}: {
  title: string;
  value: string;
  displayValue?: string;
  kind: FieldKind;
  onSave: (value: string, pin: string) => Promise<void>;
}) {
  const {t} = useLang();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(draft, pin);
      setEditing(false);
      setPin('');
    } catch (error: any) {
      Alert.alert(t('Could not update profile'), String(error?.message ?? error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[S.card, {marginBottom: 10}]}>
      <View style={[S.row, {justifyContent: 'space-between', gap: 8}]}>
        <Text style={{fontWeight: '800', color: colors.muted, flex: 1}}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setDraft(value);
            setPin('');
            setEditing(current => !current);
          }}
          style={{borderWidth: 1.5, borderColor: colors.primary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6}}>
          <Text style={{color: colors.primary, fontWeight: '800'}}>{t(editing ? 'Cancel' : 'Edit')}</Text>
        </Pressable>
      </View>
      {editing ? (
        <View style={{marginTop: 10}}>
          <TextInput
            style={S.input}
            value={draft}
            onChangeText={setDraft}
            keyboardType={kind === 'phone' ? 'phone-pad' : kind === 'days' ? 'number-pad' : 'default'}
            maxLength={kind === 'phone' ? 13 : kind === 'days' ? 3 : undefined}
            placeholder={title}
            placeholderTextColor={colors.muted}
            editable={!saving}
            autoCapitalize={kind === 'upi' ? 'none' : 'sentences'}
          />
          {kind === 'phone' && (
            <TextInput
              style={S.input}
              value={pin}
              onChangeText={setPin}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
              placeholder={t('Current PIN')}
              placeholderTextColor={colors.muted}
              editable={!saving}
            />
          )}
          <Btn title={t(saving ? 'Saving…' : 'Save')} onPress={save} disabled={saving} />
        </View>
      ) : (
        <Text style={[S.title, {marginTop: 8}]}>{displayValue ?? value}</Text>
      )}
    </View>
  );
}

export default function ShopProfileScreen() {
  const navigation = useNavigation<any>();
  const {shop, updateProfile} = useAuth();
  const {t} = useLang();
  const [uploading, setUploading] = useState(false);

  if (!shop) return <Screen><Text style={{padding: 20}}>{t('Loading…')}</Text></Screen>;

  const saveField = async (key: keyof Shop, value: string, pin: string) => {
    if (key === 'default_credit_days') {
      await updateProfile({default_credit_days: Number(value)});
    } else if (key === 'owner_name') {
      await updateProfile({owner_name: value});
    } else if (key === 'shop_name') {
      await updateProfile({shop_name: value});
    } else if (key === 'phone') {
      await updateProfile({phone: value}, pin);
    } else if (key === 'upi_id') {
      await updateProfile({upi_id: value});
    }
  };

  const uploadQr = async () => {
    setUploading(true);
    let destination = '';
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const extension = asset.mimeType?.toLowerCase().includes('png') ? 'png'
        : asset.mimeType?.toLowerCase().includes('webp') ? 'webp'
          : 'jpg';
      if (!FileSystem.documentDirectory) throw new Error('App storage is unavailable.');
      destination = `${FileSystem.documentDirectory}payment-qr-${shop.id}-${Date.now()}.${extension}`;
      await FileSystem.copyAsync({from: asset.uri, to: destination});
      await updateProfile({qr_image_uri: destination});
    } catch (error: any) {
      if (destination) {
        try {
          await FileSystem.deleteAsync(destination, {idempotent: true});
        } catch (cleanupError: any) {
          Alert.alert(
            t('Could not save QR image'),
            `${String(error?.message ?? error)}\n${String(cleanupError?.message ?? cleanupError)}`,
          );
          return;
        }
      }
      Alert.alert(t('Could not save QR image'), String(error?.message ?? error));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={S.pad} keyboardShouldPersistTaps="handled">
        <View style={[S.row, {marginVertical: 12, gap: 14}]}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
            <Text style={{fontSize: 28, color: colors.text}}>‹</Text>
          </Pressable>
          <Text style={[S.title, {fontSize: 22}]}>{t('Shop profile')}</Text>
        </View>

        <View style={[S.card, {alignItems: 'center', marginBottom: 12, paddingVertical: 20}]}>
          <View style={{width: 72, height: 72, borderRadius: 36, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center'}}>
            <Text style={{fontSize: 32, fontWeight: '800', color: colors.primary}}>
              {(shop.shop_name || 'S').charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={[S.title, {marginTop: 10}]}>{shop.shop_name}</Text>
          <Text style={S.small}>{shop.owner_name || t('Shopkeeper name not set')}</Text>
        </View>

        <EditableProfileField
          title={t('Store name')}
          value={shop.shop_name}
          kind="text"
          onSave={(value, pin) => saveField('shop_name', value, pin)}
        />
        <EditableProfileField
          title={t('Shopkeeper name')}
          value={shop.owner_name}
          displayValue={shop.owner_name || t('Not set')}
          kind="text"
          onSave={(value, pin) => saveField('owner_name', value, pin)}
        />
        <EditableProfileField
          title={t('Phone number')}
          value={shop.phone}
          displayValue={`+91 ${shop.phone}`}
          kind="phone"
          onSave={(value, pin) => saveField('phone', value, pin)}
        />
        <EditableProfileField
          title={t('Default credit due time')}
          value={String(shop.default_credit_days)}
          displayValue={`${shop.default_credit_days} ${t('days')}`}
          kind="days"
          onSave={(value, pin) => saveField('default_credit_days', value, pin)}
        />
        <Text style={[S.small, {marginTop: -4, marginBottom: 12}]}>
          {t('Credit older than this is marked Overdue.')}
        </Text>
        <EditableProfileField
          title={t('UPI ID for reminders')}
          value={shop.upi_id || ''}
          displayValue={shop.upi_id || t('Not set')}
          kind="upi"
          onSave={(value, pin) => saveField('upi_id', value, pin)}
        />
        <Text style={[S.small, {marginTop: -4, marginBottom: 12}]}>
          {t('Add your valid UPI ID; it will be included in reminders.')}
        </Text>

        <View style={[S.card, {alignItems: 'center', marginBottom: 16}]}>
          <View style={[S.row, {justifyContent: 'space-between', width: '100%'}]}>
            <Text style={{fontWeight: '800', color: colors.muted, flex: 1}}>{t('GPay QR for payments')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={uploadQr}
              disabled={uploading}
              style={{borderWidth: 1.5, borderColor: colors.primary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6, opacity: uploading ? 0.5 : 1}}>
              <Text style={{color: colors.primary, fontWeight: '800'}}>{t(uploading ? 'Uploading…' : 'Upload')}</Text>
            </Pressable>
          </View>
          {shop.qr_image_uri ? (
            <Image
              source={{uri: shop.qr_image_uri}}
              resizeMode="contain"
              style={{width: 190, height: 190, marginTop: 16, borderRadius: 14}}
            />
          ) : (
            <Text style={[S.small, {marginVertical: 18, textAlign: 'center'}]}>{t('No QR image uploaded')}</Text>
          )}
          <Btn
            title={t(uploading ? 'Uploading…' : 'Upload GPay QR')}
            onPress={uploadQr}
            disabled={uploading}
            style={{width: '100%'}}
          />
          <Text style={[S.small, {textAlign: 'center', marginTop: 10}]}>
            {t('The QR image and reminder text will be shared through WhatsApp.')}
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
