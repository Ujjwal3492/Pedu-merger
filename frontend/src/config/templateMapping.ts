export const templateMapping = {
  templateUrl: '/templates/index-template.xlsx',
  
  // Dynamic cells mapping
  projectDetails: {
    sqpNoCell: "C4",
    woDateCell: "D4",
    customerCell: "A5",
    ratingCell: "D5"
  },
  
  // Table mapping
  table: {
    startRow: 7, // Data starts at Row 7
    columns: {
      clause: 1,      // A
      itemDetails: 2, // B
      itemMake: 3,    // C
      mtcNo: 4,       // D
      pageNumber: 5,  // E
      aesl: 6,        // F
      remarks: 7      // G
    }
  }
};
