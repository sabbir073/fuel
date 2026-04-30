/** Bangladesh divisions and their districts. Used for address pickers in
 *  registration and the user's account page. Source: Bangladesh Bureau of
 *  Statistics, 8 divisions / 64 districts. */

export const BD_DIVISIONS: { name: string; districts: string[] }[] = [
  {
    name: "Dhaka",
    districts: [
      "Dhaka", "Faridpur", "Gazipur", "Gopalganj", "Kishoreganj",
      "Madaripur", "Manikganj", "Munshiganj", "Narayanganj", "Narsingdi",
      "Rajbari", "Shariatpur", "Tangail",
    ],
  },
  {
    name: "Chattogram",
    districts: [
      "Bandarban", "Brahmanbaria", "Chandpur", "Chattogram", "Cumilla",
      "Cox's Bazar", "Feni", "Khagrachhari", "Lakshmipur", "Noakhali",
      "Rangamati",
    ],
  },
  {
    name: "Khulna",
    districts: [
      "Bagerhat", "Chuadanga", "Jashore", "Jhenaidah", "Khulna",
      "Kushtia", "Magura", "Meherpur", "Narail", "Satkhira",
    ],
  },
  {
    name: "Rajshahi",
    districts: [
      "Bogura", "Joypurhat", "Naogaon", "Natore", "Chapainawabganj",
      "Pabna", "Rajshahi", "Sirajganj",
    ],
  },
  {
    name: "Rangpur",
    districts: [
      "Dinajpur", "Gaibandha", "Kurigram", "Lalmonirhat", "Nilphamari",
      "Panchagarh", "Rangpur", "Thakurgaon",
    ],
  },
  {
    name: "Sylhet",
    districts: ["Habiganj", "Moulvibazar", "Sunamganj", "Sylhet"],
  },
  {
    name: "Barishal",
    districts: ["Barguna", "Barishal", "Bhola", "Jhalokati", "Patuakhali", "Pirojpur"],
  },
  {
    name: "Mymensingh",
    districts: ["Jamalpur", "Mymensingh", "Netrokona", "Sherpur"],
  },
];
