import { Image } from 'expo-image';

const icons = {
  home: require('../../../assets/images/beacon-icons/home.svg'),
  book: require('../../../assets/images/beacon-icons/book.svg'),
  calendar: require('../../../assets/images/beacon-icons/calendar.svg'),
  ribbon: require('../../../assets/images/beacon-icons/ribbon.svg'),
  person: require('../../../assets/images/beacon-icons/person.svg'),
  notification: require('../../../assets/images/beacon-icons/notification.svg'),
  check: require('../../../assets/images/beacon-icons/check-green.svg'),
};

export function BeaconIcon({ name, tint, size = 24 }: {
  name: keyof typeof icons;
  tint?: string;
  size?: number;
}) {
  return <Image source={icons[name]} tintColor={tint} contentFit="contain" style={{ width: size, height: size }} />;
}
